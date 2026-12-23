/**
 * Web Worker per rilevamento automatico BPM lato client:
 * 1. Low-pass filter (1-pole ~180 Hz) per isolare cassa/basso
 * 2. Envelope di energia & funzione di onset (half-wave rectified difference)
 * 3. Autocorrelazione nel range 65–175 BPM (con bias morbido hip-hop/rap ~85-100 BPM)
 * 4. Suggerimento offset del drop (primo punto in cui l'energia supera la soglia sostenuta)
 * 5. Picchi waveform normalizzati per il marker visivo (primi ~45s)
 */

export interface BpmWorkerRequest {
  pcm: Float32Array;
  sampleRate: number;
  durationSec: number;
}

export interface BpmWorkerProgress {
  type: 'progress';
  stage: string;
}

export interface BpmWorkerResult {
  type: 'result';
  bpm: number;
  confidence: number;
  offsetSec: number;
  waveformPeaks: number[];
  waveformWindowSec: number;
}

export type BpmWorkerResponse = BpmWorkerProgress | BpmWorkerResult;

const WAVEFORM_POINTS = 64;

function computeLowPassOnset(
  pcm: Float32Array,
  sampleRate: number,
): { env: Float32Array; onset: Float32Array; hopRate: number } {
  // Decimazione a blocchi ~10 ms (hopRate ≈ 100 Hz)
  const hopSize = Math.max(128, Math.floor(sampleRate * 0.01));
  const hopRate = sampleRate / hopSize;
  const numFrames = Math.floor(pcm.length / hopSize);

  const env = new Float32Array(numFrames);

  // Filtro low-pass 1-polo attorno a 180 Hz per enfatizzare la cassa
  const fc = 180;
  const rc = 1 / (2 * Math.PI * fc);
  const dt = 1 / sampleRate;
  const alpha = dt / (rc + dt);

  let lpState = 0;
  for (let f = 0; f < numFrames; f++) {
    const start = f * hopSize;
    let sumSq = 0;
    for (let i = 0; i < hopSize; i++) {
      lpState = lpState + alpha * (pcm[start + i] - lpState);
      sumSq += lpState * lpState;
    }
    env[f] = Math.sqrt(sumSq / hopSize);
  }

  // Funzione di onset: differenza positiva rispetto alla media locale precedente
  const onset = new Float32Array(numFrames);
  const avgWin = 6;
  for (let f = 1; f < numFrames; f++) {
    const from = Math.max(0, f - avgWin);
    let localAvg = 0;
    for (let j = from; j < f; j++) localAvg += env[j];
    localAvg /= Math.max(1, f - from);
    const diff = env[f] - localAvg;
    onset[f] = diff > 0 ? diff : 0;
  }

  return { env, onset, hopRate };
}

function estimateBpmAutocorrelation(
  onset: Float32Array,
  hopRate: number,
): { bpm: number; confidence: number } {
  const minBpm = 65;
  const maxBpm = 175;
  const minLag = Math.max(1, Math.floor((60 / maxBpm) * hopRate));
  const maxLag = Math.min(Math.floor(onset.length / 2), Math.ceil((60 / minBpm) * hopRate));

  if (maxLag <= minLag) {
    return { bpm: 90, confidence: 0 };
  }

  // Limita la finestra di analisi ai primi ~60 secondi ad energia attiva
  const maxFrames = Math.min(onset.length, Math.floor(hopRate * 60));

  let bestScore = -1;
  let secondScore = -1;
  let bestLag = Math.round((60 / 90) * hopRate);
  let meanScore = 0;
  let count = 0;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let corr = 0;
    const limit = maxFrames - lag;
    for (let i = 0; i < limit; i++) {
      corr += onset[i] * onset[i + lag];
    }
    const norm = corr / Math.max(1, limit);

    // Peso percettivo morbido centrato sui BPM classici freestyle (85–115 BPM)
    const candBpm = (60 * hopRate) / lag;
    const center = 98;
    const weight = 1 + 0.14 * Math.exp(-Math.pow((candBpm - center) / 38, 2));
    const score = norm * weight;

    meanScore += score;
    count++;

    if (score > bestScore) {
      secondScore = bestScore;
      bestScore = score;
      bestLag = lag;
    } else if (score > secondScore) {
      secondScore = score;
    }
  }

  meanScore /= Math.max(1, count);
  let bpm = (60 * hopRate) / bestLag;

  // Normalizza ottave estreme
  while (bpm < 68) bpm *= 2;
  while (bpm > 170) bpm /= 2;

  const rounded = Math.round(bpm);
  const confidence =
    meanScore > 0 ? Math.min(1, Math.max(0, (bestScore - meanScore) / (bestScore + 1e-6))) : 0;

  return { bpm: rounded, confidence };
}

function suggestDropOffset(env: Float32Array, hopRate: number, durationSec: number): number {
  if (env.length === 0) return 0;

  // Calcola energia di riferimento (80° percentile)
  const sorted = Array.from(env).sort((a, b) => a - b);
  const p80 = sorted[Math.floor(sorted.length * 0.8)] || 0;
  if (p80 <= 1e-5) return 0;

  const threshold = p80 * 0.58;
  const sustainFrames = Math.max(5, Math.floor(hopRate * 0.6));
  const maxSearchFrame = Math.min(env.length - sustainFrames, Math.floor(hopRate * Math.min(45, durationSec * 0.5)));

  for (let i = 0; i < maxSearchFrame; i++) {
    let hits = 0;
    for (let j = 0; j < sustainFrames; j++) {
      if (env[i + j] >= threshold) hits++;
    }
    if (hits >= sustainFrames * 0.45) {
      // Arrotonda a 0.5 s per comodità d'uso
      const rawSec = i / hopRate;
      return Math.round(rawSec * 2) / 2;
    }
  }
  return 0;
}

function buildWaveformPeaks(
  pcm: Float32Array,
  sampleRate: number,
  windowSec: number,
): number[] {
  const sampleLimit = Math.min(pcm.length, Math.floor(sampleRate * windowSec));
  const bucketSize = Math.max(1, Math.floor(sampleLimit / WAVEFORM_POINTS));
  const peaks: number[] = [];
  let maxPeak = 0;

  for (let b = 0; b < WAVEFORM_POINTS; b++) {
    const start = b * bucketSize;
    const end = Math.min(sampleLimit, start + bucketSize);
    let peak = 0;
    for (let i = start; i < end; i += 4) {
      const abs = Math.abs(pcm[i]);
      if (abs > peak) peak = abs;
    }
    peaks.push(peak);
    if (peak > maxPeak) maxPeak = peak;
  }

  const norm = maxPeak > 1e-5 ? maxPeak : 1;
  return peaks.map((p) => Number((p / norm).toFixed(3)));
}

self.onmessage = (event: MessageEvent<BpmWorkerRequest>) => {
  const { pcm, sampleRate, durationSec } = event.data;

  self.postMessage({
    type: 'progress',
    stage: 'Filtro low-pass e analisi energia cassa...',
  } satisfies BpmWorkerResponse);

  const { env, onset, hopRate } = computeLowPassOnset(pcm, sampleRate);

  self.postMessage({
    type: 'progress',
    stage: 'Autocorrelazione 65–175 BPM...',
  } satisfies BpmWorkerResponse);

  const { bpm, confidence } = estimateBpmAutocorrelation(onset, hopRate);
  const offsetSec = suggestDropOffset(env, hopRate, durationSec);
  const waveformWindowSec = Math.min(45, Math.max(15, Math.round(durationSec)));
  const waveformPeaks = buildWaveformPeaks(pcm, sampleRate, waveformWindowSec);

  self.postMessage({
    type: 'result',
    bpm,
    confidence,
    offsetSec,
    waveformPeaks,
    waveformWindowSec,
  } satisfies BpmWorkerResponse);
};
