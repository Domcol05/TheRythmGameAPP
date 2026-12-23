import type { AudioProfile } from '../types';

export interface AudioMixerConfig {
  profile: AudioProfile;
  micOnlyNatural: boolean;
  beatRecVolPct: number; // 0..100 (default ~40%)
  voiceRecVolPct: number; // 80..200 (default ~150%)
  micLagMs: number; // 0..120 (default ~35ms)
}

export interface AudioLevels {
  voice: number; // 0..1
  beat: number; // 0..1
}

type NavigatorWithAudioSession = Navigator & {
  audioSession?: {
    type: 'auto' | 'playback' | 'transient' | 'transient-solo' | 'ambient' | 'play-and-record';
  };
};

/**
 * Web Audio API mixer con Record Bus dedicato per la registrazione interna:
 * - Profilo "Solo iPhone / Speaker": echoCancellation ON, noiseSuppression ON,
 *   autoGainControl OFF, High-Pass 80Hz -> Compressore vocale -> Gain voce (~140-160%)
 *   -> Delay compensazione micLagMs -> Limiter finale.
 *   Beat pulito nel Record Bus (~35-45%).
 * - Opzione backup "Solo Mic Naturale": registra solo la traccia voce elaborata.
 * - Profilo "Cuffie / AirPods": echoCancellation OFF.
 * - Imposta navigator.audioSession.type = 'play-and-record' dove supportato (iOS Safari).
 */
export class AudioMixer {
  private ctx: AudioContext | null = null;
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private beatSourceMap = new WeakMap<HTMLMediaElement, MediaElementAudioSourceNode>();

  // Nodi catena voce
  private hpFilter: BiquadFilterNode | null = null;
  private voiceComp: DynamicsCompressorNode | null = null;
  private voiceGain: GainNode | null = null;
  private micDelay: DelayNode | null = null;
  private voiceAnalyser: AnalyserNode | null = null;
  private voiceData: Uint8Array<ArrayBuffer> | null = null;

  // Nodi catena beat
  private beatRecGain: GainNode | null = null;
  private beatAnalyser: AnalyserNode | null = null;
  private beatData: Uint8Array<ArrayBuffer> | null = null;

  // Bus di registrazione finale + limiter anti-clipping
  private limiter: DynamicsCompressorNode | null = null;
  private recordDestination: MediaStreamAudioDestinationNode | null = null;

  private prevAudioSessionType:
    | 'auto'
    | 'playback'
    | 'transient'
    | 'transient-solo'
    | 'ambient'
    | 'play-and-record'
    | null = null;

  public async setup(
    sharedCtx: AudioContext,
    config: AudioMixerConfig,
    beatElement?: HTMLMediaElement | null,
  ): Promise<MediaStream | null> {
    this.teardown();
    this.ctx = sharedCtx;

    // iOS Safari Audio Session
    const nav = navigator as NavigatorWithAudioSession;
    if (nav.audioSession) {
      try {
        this.prevAudioSessionType = nav.audioSession.type;
        nav.audioSession.type = 'play-and-record';
      } catch {
        // Ignora se non modificabile
      }
    }

    if (sharedCtx.state === 'suspended') {
      try {
        await sharedCtx.resume();
      } catch {
        // Ignora
      }
    }

    // Limiter finale -> MediaStreamAudioDestinationNode (Record Bus)
    const limiter = sharedCtx.createDynamicsCompressor();
    limiter.threshold.value = -1.5;
    limiter.knee.value = 0;
    limiter.ratio.value = 18;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.1;

    const recordDestination = sharedCtx.createMediaStreamDestination();
    limiter.connect(recordDestination);

    this.limiter = limiter;
    this.recordDestination = recordDestination;

    // 1) Richiesta microfono con vincoli specifici per profilo
    const isSpeaker = config.profile === 'speaker';
    try {
      this.micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: isSpeaker,
          noiseSuppression: isSpeaker,
          autoGainControl: false,
          channelCount: 1,
        },
        video: false,
      });

      const micSource = sharedCtx.createMediaStreamSource(this.micStream);
      const hpFilter = sharedCtx.createBiquadFilter();
      hpFilter.type = 'highpass';
      hpFilter.frequency.value = 80;
      hpFilter.Q.value = 0.707;

      const voiceComp = sharedCtx.createDynamicsCompressor();
      voiceComp.threshold.value = -22;
      voiceComp.knee.value = 18;
      voiceComp.ratio.value = 4.5;
      voiceComp.attack.value = 0.005;
      voiceComp.release.value = 0.14;

      const voiceGain = sharedCtx.createGain();
      voiceGain.gain.value = config.voiceRecVolPct / 100;

      const micDelay = sharedCtx.createDelay(0.5);
      micDelay.delayTime.value = Math.max(0, Math.min(0.45, config.micLagMs / 1000));

      const voiceAnalyser = sharedCtx.createAnalyser();
      voiceAnalyser.fftSize = 256;

      micSource.connect(hpFilter);
      hpFilter.connect(voiceComp);
      voiceComp.connect(voiceGain);
      voiceGain.connect(micDelay);
      micDelay.connect(voiceAnalyser);
      voiceAnalyser.connect(limiter);

      this.micSource = micSource;
      this.hpFilter = hpFilter;
      this.voiceComp = voiceComp;
      this.voiceGain = voiceGain;
      this.micDelay = micDelay;
      this.voiceAnalyser = voiceAnalyser;
      this.voiceData = new Uint8Array(new ArrayBuffer(voiceAnalyser.frequencyBinCount));
    } catch {
      // Permesso microfono negato: il Record Bus potrà contenere almeno il beat
      this.micStream = null;
    }

    // 2) Routing beat pulito verso speaker E (se non "Solo Mic Naturale") verso Record Bus
    if (beatElement) {
      try {
        let beatSource = this.beatSourceMap.get(beatElement);
        if (!beatSource) {
          beatSource = sharedCtx.createMediaElementSource(beatElement);
          this.beatSourceMap.set(beatElement, beatSource);
        } else {
          try {
            beatSource.disconnect();
          } catch {
            // ok
          }
        }

        // Uscita speaker pulita
        beatSource.connect(sharedCtx.destination);

        // Bus registrazione beat
        const beatRecGain = sharedCtx.createGain();
        beatRecGain.gain.value = config.micOnlyNatural ? 0 : config.beatRecVolPct / 100;

        const beatAnalyser = sharedCtx.createAnalyser();
        beatAnalyser.fftSize = 256;

        beatSource.connect(beatRecGain);
        beatRecGain.connect(beatAnalyser);
        beatAnalyser.connect(limiter);

        this.beatRecGain = beatRecGain;
        this.beatAnalyser = beatAnalyser;
        this.beatData = new Uint8Array(new ArrayBuffer(beatAnalyser.frequencyBinCount));
      } catch {
        // Se createMediaElementSource fallisce (es. CORS o elemento già legato ad altro AudioContext)
      }
    }

    return recordDestination.stream;
  }

  public updateConfig(partial: Partial<AudioMixerConfig>): void {
    const t = this.ctx?.currentTime ?? 0;
    if (partial.voiceRecVolPct !== undefined && this.voiceGain && this.ctx) {
      this.voiceGain.gain.setTargetAtTime(partial.voiceRecVolPct / 100, t, 0.02);
    }
    if (
      (partial.beatRecVolPct !== undefined || partial.micOnlyNatural !== undefined) &&
      this.beatRecGain &&
      this.ctx
    ) {
      const target = partial.micOnlyNatural ? 0 : (partial.beatRecVolPct ?? 40) / 100;
      this.beatRecGain.gain.setTargetAtTime(target, t, 0.02);
    }
    if (partial.micLagMs !== undefined && this.micDelay && this.ctx) {
      const delaySec = Math.max(0, Math.min(0.45, partial.micLagMs / 1000));
      this.micDelay.delayTime.setTargetAtTime(delaySec, t, 0.02);
    }
  }

  public getLevels(): AudioLevels {
    const readRms = (
      analyser: AnalyserNode | null,
      buf: Uint8Array<ArrayBuffer> | null,
    ): number => {
      if (!analyser || !buf) return 0;
      analyser.getByteTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) {
        const v = (buf[i] - 128) / 128;
        sum += v * v;
      }
      return Math.min(1, Math.sqrt(sum / buf.length) * 3.2);
    };

    return {
      voice: readRms(this.voiceAnalyser, this.voiceData),
      beat: readRms(this.beatAnalyser, this.beatData),
    };
  }

  public hasMic(): boolean {
    return !!this.micStream;
  }

  public teardown(): void {
    try {
      this.micSource?.disconnect();
      this.hpFilter?.disconnect();
      this.voiceComp?.disconnect();
      this.voiceGain?.disconnect();
      this.micDelay?.disconnect();
      this.voiceAnalyser?.disconnect();
      this.beatRecGain?.disconnect();
      this.beatAnalyser?.disconnect();
      this.limiter?.disconnect();
      this.recordDestination?.disconnect();
    } catch {
      // Safe cleanup
    }

    if (this.micStream) {
      this.micStream.getTracks().forEach((tr) => tr.stop());
      this.micStream = null;
    }

    this.micSource = null;
    this.hpFilter = null;
    this.voiceComp = null;
    this.voiceGain = null;
    this.micDelay = null;
    this.voiceAnalyser = null;
    this.voiceData = null;
    this.beatRecGain = null;
    this.beatAnalyser = null;
    this.beatData = null;
    this.limiter = null;
    this.recordDestination = null;

    // Ripristina audioSession precedente su iOS
    const nav = navigator as NavigatorWithAudioSession;
    if (nav.audioSession && this.prevAudioSessionType) {
      try {
        nav.audioSession.type = this.prevAudioSessionType;
      } catch {
        // ignore
      }
      this.prevAudioSessionType = null;
    }
  }
}

export const audioMixer = new AudioMixer();
