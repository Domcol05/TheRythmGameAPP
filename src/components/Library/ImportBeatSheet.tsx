import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { useAppStore } from '../../state/useAppStore';
import type { BeatItem } from '../../types';
import type { BpmWorkerResponse } from '../../workers/bpmWorker';

const LOCAL_GRADS = [
  'linear-gradient(135deg,#FACC15,#FF6B93)',
  'linear-gradient(135deg,#53C4FF,#6A42F4)',
  'linear-gradient(135deg,#4ADE80,#251278)',
  'linear-gradient(135deg,#FF9F24,#C93A62)',
];

function mixToMono(buffer: AudioBuffer): Float32Array {
  const { numberOfChannels, length } = buffer;
  if (numberOfChannels === 1) {
    return buffer.getChannelData(0).slice();
  }
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.getChannelData(1);
  const mono = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    mono[i] = 0.5 * (ch0[i] + ch1[i]);
  }
  return mono;
}

export const ImportBeatSheet: React.FC = () => {
  const openSheet = useAppStore((s) => s.openSheet);
  const setOpenSheet = useAppStore((s) => s.setOpenSheet);
  const addLocalBeat = useAppStore((s) => s.addLocalBeat);
  const showToast = useAppStore((s) => s.showToast);

  const isOpen = openSheet === 'import';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const tapTimesRef = useRef<number[]>([]);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileLabel, setFileLabel] = useState('Seleziona un file .mp3 / .wav / .m4a');
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('Producer Locale');
  const [genre, setGenre] = useState<BeatItem['filterTag']>('Boom Bap');
  const [bpm, setBpm] = useState(92);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [offset, setOffset] = useState(0);
  const [durationSec, setDurationSec] = useState(160);
  const [waveformWindowSec, setWaveformWindowSec] = useState(30);
  const [waveformPeaks, setWaveformPeaks] = useState<number[] | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [scanStatus, setScanStatus] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const fallbackBars = useMemo(() => {
    const arr: number[] = [];
    for (let i = 0; i < 64; i++) {
      arr.push(i < 12 ? 0.2 + (i % 4) * 0.05 : 0.35 + Math.abs(Math.sin(i * 0.35)) * 0.6);
    }
    return arr;
  }, []);

  const bars = waveformPeaks ?? fallbackBars;

  const analyzeFile = async (file: File) => {
    setAnalyzing(true);
    setConfidence(null);
    setScanStatus('Decodifica audio in corso...');

    let audioCtx: AudioContext | null = null;
    try {
      const arrayBuffer = await file.arrayBuffer();
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtx = new Ctx();
      const decoded = await audioCtx.decodeAudioData(arrayBuffer);
      const dur = decoded.duration;
      setDurationSec(Math.max(1, Math.round(dur)));

      const mono = mixToMono(decoded);
      const sampleRate = decoded.sampleRate;

      // Termina eventuale worker precedente
      workerRef.current?.terminate();
      const worker = new Worker(new URL('../../workers/bpmWorker.ts', import.meta.url), {
        type: 'module',
      });
      workerRef.current = worker;

      worker.onmessage = (ev: MessageEvent<BpmWorkerResponse>) => {
        const msg = ev.data;
        if (msg.type === 'progress') {
          setScanStatus(msg.stage);
        } else if (msg.type === 'result') {
          setBpm(msg.bpm);
          setConfidence(msg.confidence);
          setOffset(msg.offsetSec);
          setWaveformPeaks(msg.waveformPeaks);
          setWaveformWindowSec(msg.waveformWindowSec);
          setAnalyzing(false);
          setScanStatus(
            `Rilevato: ${msg.bpm} BPM (${Math.round(msg.confidence * 100)}% affidabilità) · Drop ${msg.offsetSec.toFixed(1)}s`,
          );
          worker.terminate();
          workerRef.current = null;
        }
      };

      worker.onerror = () => {
        setAnalyzing(false);
        setScanStatus('Impossibile analizzare automaticamente: imposta il BPM manualmente.');
        worker.terminate();
        workerRef.current = null;
      };

      worker.postMessage(
        { pcm: mono, sampleRate, durationSec: dur },
        [mono.buffer],
      );
    } catch {
      setAnalyzing(false);
      setScanStatus('Formato non decodificabile: puoi comunque impostare BPM e salvare.');
    } finally {
      if (audioCtx) {
        void audioCtx.close().catch(() => {});
      }
    }
  };

  const handlePickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setSelectedFile(f);
    setFileLabel(f.name);
    setTitle(f.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim());
    void analyzeFile(f);
  };

  const handleTap = () => {
    const now = performance.now();
    const list = tapTimesRef.current;
    list.push(now);
    if (list.length > 6) list.shift();
    if (list.length >= 2) {
      let sum = 0;
      for (let i = 1; i < list.length; i++) sum += list[i] - list[i - 1];
      const avg = sum / (list.length - 1);
      setBpm(Math.min(200, Math.max(50, Math.round(60000 / avg))));
      setConfidence(null);
    }
  };

  const resetForm = () => {
    setSelectedFile(null);
    setFileLabel('Seleziona un file .mp3 / .wav / .m4a');
    setTitle('');
    setArtist('Producer Locale');
    setBpm(92);
    setConfidence(null);
    setOffset(0);
    setWaveformPeaks(null);
    setWaveformWindowSec(30);
    setScanStatus(null);
    setAnalyzing(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSave = async () => {
    if (!selectedFile) {
      showToast('Seleziona prima un file audio (.mp3, .wav, .m4a)');
      return;
    }

    setSaving(true);
    try {
      const cleanTitle = title.trim() || selectedFile.name.replace(/\.[^/.]+$/, '');
      const grad = LOCAL_GRADS[Math.floor(Math.random() * LOCAL_GRADS.length)];
      await addLocalBeat({
        id: `loc-${Date.now()}`,
        title: cleanTitle,
        artist: artist.trim() || 'Locale',
        bpm,
        offset,
        duration: durationSec,
        genre,
        filterTag: genre,
        fav: false,
        grad,
        blob: selectedFile,
        mimeType: selectedFile.type || 'audio/mpeg',
        sizeBytes: selectedFile.size,
        createdAt: Date.now(),
      });
      setOpenSheet(null);
      showToast(`Salvato "${cleanTitle}" (${bpm} BPM) in IndexedDB`);
      resetForm();
    } catch {
      showToast('Errore salvataggio in IndexedDB');
    } finally {
      setSaving(false);
    }
  };

  const markerPct = Math.max(0, Math.min(100, (offset / Math.max(1, waveformWindowSec)) * 100));

  return (
    <aside className={`sheet-panel ${isOpen ? 'open' : ''}`} aria-label="Importa brano e rileva BPM">
      <div className="w-10 h-1 rounded-full bg-white/30 mx-auto mt-2.5 mb-2 shrink-0" />
      <div className="flex items-center justify-between px-5 pb-3 border-b border-white/10 shrink-0">
        <h2 className="text-[17px] font-black">Importa &amp; Rileva BPM</h2>
        <button
          type="button"
          onClick={() => setOpenSheet(null)}
          className="pressable w-8 h-8 rounded-full bg-white/12 flex items-center justify-center"
          aria-label="Chiudi"
        >
          <X size={16} />
        </button>
      </div>

      <div className="overflow-y-auto no-scrollbar p-5 space-y-4 pb-10">
        {/* Dropzone file */}
        <div className="p-3.5 rounded-2xl border-2 border-dashed border-white/25 bg-white/6 text-center space-y-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp3,.wav,.m4a,audio/mpeg,audio/wav,audio/mp4,audio/*"
            onChange={handlePickFile}
            className="hidden"
          />
          <div className="text-[12px] font-bold text-white/85 truncate">{fileLabel}</div>
          <div className="flex justify-center gap-2">
            <button
              type="button"
              disabled={analyzing}
              onClick={() => fileInputRef.current?.click()}
              className="pressable px-4 py-1.5 rounded-full bg-white/15 text-[11px] font-bold disabled:opacity-50"
            >
              {selectedFile ? 'Cambia file' : 'Scegli file'}
            </button>
          </div>
          {scanStatus && (
            <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#4ADE80]">
              {analyzing && <Loader2 size={12} className="animate-spin" />}
              <span>{scanStatus}</span>
            </div>
          )}
        </div>

        {/* Metadati */}
        <div className="grid grid-cols-2 gap-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Titolo beat"
            className="px-3 py-2 rounded-xl bg-black/25 border border-white/15 text-[12px] outline-none"
          />
          <input
            type="text"
            value={artist}
            onChange={(e) => setArtist(e.target.value)}
            placeholder="Artista / Producer"
            className="px-3 py-2 rounded-xl bg-black/25 border border-white/15 text-[12px] outline-none"
          />
        </div>

        <select
          value={genre}
          onChange={(e) => setGenre(e.target.value as BeatItem['filterTag'])}
          className="w-full px-3 py-2 rounded-xl bg-[#1f1154] border border-white/15 text-[12px] outline-none"
        >
          <option value="Boom Bap">Boom Bap</option>
          <option value="Trap">Trap</option>
          <option value="Drill">Drill</option>
          <option value="Chill">Chill</option>
        </select>

        {/* Display BPM + controlli + Tap BPM */}
        <div className="p-3.5 rounded-2xl bg-white/8 border border-white/12 text-center space-y-2.5">
          <div className="flex items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-wider text-white/55">
            <span>BPM rilevato / manuale</span>
            {confidence !== null && (
              <span className="text-[#4ADE80] tabular">
                {Math.round(confidence * 100)}% conf.
              </span>
            )}
          </div>
          <div className="tabular text-[34px] font-black text-[#FACC15] leading-none">{bpm}</div>
          <div className="grid grid-cols-5 gap-1.5">
            <button
              type="button"
              onClick={() => setBpm((v) => Math.max(50, Math.round(v / 2)))}
              className="pressable py-1.5 rounded-xl bg-white/12 text-[11px] font-black"
            >
              ÷2
            </button>
            <button
              type="button"
              onClick={() => setBpm((v) => Math.max(50, v - 1))}
              className="pressable py-1.5 rounded-xl bg-white/12 text-[12px] font-black"
            >
              -1
            </button>
            <button
              type="button"
              onClick={handleTap}
              className="pressable py-1.5 rounded-xl bg-[#53C4FF] text-[#1A103D] text-[10px] font-black"
            >
              TAP
            </button>
            <button
              type="button"
              onClick={() => setBpm((v) => Math.min(200, v + 1))}
              className="pressable py-1.5 rounded-xl bg-white/12 text-[12px] font-black"
            >
              +1
            </button>
            <button
              type="button"
              onClick={() => setBpm((v) => Math.min(200, Math.round(v * 2)))}
              className="pressable py-1.5 rounded-xl bg-white/12 text-[11px] font-black"
            >
              ×2
            </button>
          </div>
        </div>

        {/* Waveform SVG + Marker Start Offset */}
        <div className="p-3.5 rounded-2xl bg-white/8 border border-white/12 space-y-2">
          <div className="flex justify-between text-[11px] font-bold">
            <span>Start Offset (salta intro)</span>
            <span className="tabular text-[#FACC15]">{offset.toFixed(1)} s</span>
          </div>
          <div className="relative h-14 rounded-xl bg-black/30 overflow-hidden flex items-center px-1">
            <svg viewBox="0 0 320 50" preserveAspectRatio="none" className="w-full h-10 opacity-90">
              {bars.map((peak, idx) => {
                const x = idx * 5 + 1;
                const amp = Math.max(4, peak * 42);
                const isAfterOffset = (idx / bars.length) * 100 >= markerPct;
                return (
                  <rect
                    key={idx}
                    x={x}
                    y={25 - amp / 2}
                    width={3.2}
                    height={amp}
                    rx={1.5}
                    fill={isAfterOffset ? '#FACC15' : '#FFFFFF'}
                    opacity={isAfterOffset ? 0.92 : 0.38}
                  />
                );
              })}
            </svg>
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-[#FACC15] shadow-[0_0_8px_#FACC15]"
              style={{ left: `${markerPct}%` }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={waveformWindowSec}
            step={0.5}
            value={Math.min(offset, waveformWindowSec)}
            onChange={(e) => setOffset(Number(e.target.value))}
            className="ios-slider"
          />
        </div>

        <button
          type="button"
          disabled={analyzing || saving || !selectedFile}
          onClick={() => void handleSave()}
          className="pressable btn-gold w-full py-3 rounded-full text-[13px] disabled:opacity-50"
        >
          {saving ? 'Salvataggio...' : 'Salva nella libreria'}
        </button>
      </div>
    </aside>
  );
};
