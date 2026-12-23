import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { beatAudioPlayer } from '../../core/beatAudioPlayer';
import { RHYME_COLORS, SETUP_PACKS } from '../../core/rhymeEngine';
import { selectActiveBeat, useAppStore } from '../../state/useAppStore';
import type { FillMode, RhymeScheme } from '../../types';

const fmtTime = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const SCHEMES: Array<{ id: RhymeScheme; label: string }> = [
  { id: 'AABB', label: 'AABB' },
  { id: 'ABAB', label: 'ABAB' },
  { id: 'AAAA', label: 'AAAA' },
  { id: 'NONE', label: 'Niente' },
];

const FILL_MODES: Array<{ id: FillMode; label: string }> = [
  { id: 'all', label: 'Tutte' },
  { id: 'first', label: 'Prima' },
  { id: 'last', label: 'Ultima' },
  { id: 'none', label: 'Vuoto' },
];

const DURATIONS: Array<{ value: number; label: string; span2?: boolean }> = [
  { value: 8, label: '8' },
  { value: 16, label: '16' },
  { value: 32, label: '32' },
  { value: 64, label: '64' },
  { value: 48, label: 'Intero', span2: true },
];

export const SetupView: React.FC = () => {
  const activeView = useAppStore((s) => s.activeView);
  const packIdx = useAppStore((s) => s.packIdx);
  const setPackIdx = useAppStore((s) => s.setPackIdx);
  const scheme = useAppStore((s) => s.scheme);
  const setScheme = useAppStore((s) => s.setScheme);
  const fillMode = useAppStore((s) => s.fillMode);
  const setFillMode = useAppStore((s) => s.setFillMode);
  const durationBars = useAppStore((s) => s.durationBars);
  const setDurationBars = useAppStore((s) => s.setDurationBars);

  const beat = useAppStore(selectActiveBeat);
  const previewPlaying = useAppStore((s) => s.previewPlaying);
  const previewTime = useAppStore((s) => s.previewTime);
  const setPreviewPlaying = useAppStore((s) => s.setPreviewPlaying);
  const setPreviewTime = useAppStore((s) => s.setPreviewTime);
  const seekPreview = useAppStore((s) => s.seekPreview);
  const stepBeat = useAppStore((s) => s.stepBeat);
  const shuffleOn = useAppStore((s) => s.shuffleOn);
  const repeatOn = useAppStore((s) => s.repeatOn);
  const toggleShuffle = useAppStore((s) => s.toggleShuffle);
  const toggleRepeat = useAppStore((s) => s.toggleRepeat);

  const recEnabled = useAppStore((s) => s.recEnabled);
  const recLayout = useAppStore((s) => s.recLayout);
  const toggleRec = useAppStore((s) => s.toggleRec);
  const switchTab = useAppStore((s) => s.switchTab);
  const setOpenSheet = useAppStore((s) => s.setOpenSheet);

  const [packAnim, setPackAnim] = useState(false);

  // Sincronizza timer anteprima con beatAudioPlayer reale (fallback fluido via rAF)
  useEffect(() => {
    if (!previewPlaying) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (beatAudioPlayer.isPlaying()) {
        setPreviewTime(beatAudioPlayer.getCurrentTime());
      } else {
        const cur = useAppStore.getState().previewTime;
        const dur = selectActiveBeat(useAppStore.getState()).duration || 120;
        setPreviewTime((cur + dt) % dur);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [previewPlaying, setPreviewTime]);

  const cyclePack = (delta: number) => {
    setPackAnim(true);
    setTimeout(() => {
      setPackIdx((packIdx + delta + SETUP_PACKS.length) % SETUP_PACKS.length);
      setPackAnim(false);
    }, 90);
  };

  const pack = SETUP_PACKS[packIdx];

  return (
    <section
      className={`view-layer px-4 overflow-y-auto no-scrollbar ${
        activeView !== 'setup' ? 'hidden-view' : ''
      }`}
      style={{
        paddingTop: 'max(14px, calc(env(safe-area-inset-top, 0px) + 12px))',
        paddingBottom: 'calc(max(14px, calc(env(safe-area-inset-bottom, 0px) + 12px)) + 112px)',
      }}
    >
      {/* Header compatto */}
      <header className="flex items-center justify-between pt-0.5 pb-2 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="flex flex-col items-start leading-none select-none">
            <span className="logo-pill bg-[#FFF8E6] text-[#1C1245] text-[9px] -rotate-2 z-10">
              THE
            </span>
            <span className="logo-pill bg-[#1D1247] text-[#FFF8E6] text-[12px] -mt-1 z-20 border border-white/15">
              RHYME
            </span>
            <span className="logo-pill bg-[#FFF8E6] text-[#1C1245] text-[9px] -mt-1 rotate-1 z-10">
              GAME
            </span>
          </div>
          <div className="w-2.5 h-2.5 rounded-full bg-gradient-to-br from-[#FFE066] to-[#F97316] shadow-[0_0_12px_#FF9F24] -mt-6 -ml-1.5" />
        </div>
        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase bg-white/12 border border-white/15 text-white/85">
          IT · PWA
        </span>
      </header>

      {/* Card 1: Scegli le parole */}
      <article className="glass-card p-3.5 mb-2.5 shrink-0">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[13px] font-bold text-white/95 tracking-tight">1 · Scegli le parole</h2>
          <span className="text-[11px] font-semibold text-[#FACC15]">{pack.name}</span>
        </div>

        {/* Carosello mini-griglia 4x4 */}
        <div className="flex items-center gap-2 mb-2.5">
          <button
            type="button"
            onClick={() => cyclePack(-1)}
            className="pressable w-8 h-8 rounded-full bg-white/10 border border-white/15 flex items-center justify-center shrink-0"
            aria-label="Pack precedente"
          >
            <ChevronLeft size={16} strokeWidth={2.5} />
          </button>

          <div
            className="flex-1 grid grid-cols-4 gap-1.5 transition-all duration-200"
            style={{
              opacity: packAnim ? 0 : 1,
              transform: packAnim ? 'scale(0.97)' : 'scale(1)',
            }}
          >
            {pack.words.map((word, r) => {
              const c = RHYME_COLORS[pack.colors[r]];
              return (
                <React.Fragment key={`${pack.name}-${r}`}>
                  <div className="h-[26px] rounded-lg bg-[#150b42]/60 border border-white/10" />
                  <div
                    className={`h-[26px] rounded-lg border border-white/10 ${
                      r === 0 ? 'bg-[#ded6ff]/85' : 'bg-[#150b42]/60'
                    }`}
                  />
                  <div className="h-[26px] rounded-lg bg-[#150b42]/60 border border-white/10" />
                  <div
                    className="h-[26px] rounded-lg rhyme-chip text-[9px] flex items-center justify-center px-0.5 truncate"
                    style={{ background: c.bg, borderBottomColor: c.border }}
                  >
                    {word}
                  </div>
                </React.Fragment>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => cyclePack(1)}
            className="pressable w-8 h-8 rounded-full bg-white/10 border border-white/15 flex items-center justify-center shrink-0"
            aria-label="Pack successivo"
          >
            <ChevronRight size={16} strokeWidth={2.5} />
          </button>
        </div>

        {/* Selettori Schema, Modalità, Durata */}
        <div className="space-y-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-white/55 mb-1.5">
              Schema rime
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {SCHEMES.map((opt) => {
                const active = scheme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScheme(opt.id)}
                    className={`pressable py-1.5 rounded-xl text-[11px] ${
                      active
                        ? 'font-extrabold bg-[#FACC15] text-[#1A103D] shadow-sm'
                        : 'font-bold bg-white/10 text-white/80'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-white/55 mb-1.5">
                Modalità
              </div>
              <div className="grid grid-cols-2 gap-1">
                {FILL_MODES.map((opt) => {
                  const active = fillMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFillMode(opt.id)}
                      className={`pressable py-1.5 rounded-lg text-[10px] ${
                        active
                          ? 'font-extrabold bg-[#FACC15] text-[#1A103D]'
                          : 'font-bold bg-white/10 text-white/80'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-white/55 mb-1.5">
                Durata (barre)
              </div>
              <div className="grid grid-cols-3 gap-1">
                {DURATIONS.map((opt) => {
                  const active = durationBars === opt.value;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setDurationBars(opt.value)}
                      className={`pressable py-1.5 rounded-lg text-[10px] tabular ${
                        opt.span2 ? 'col-span-2' : ''
                      } ${
                        active
                          ? 'font-extrabold bg-[#FACC15] text-[#1A103D]'
                          : 'font-bold bg-white/10 text-white/80'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </article>

      {/* Card 2: Scegli il beat */}
      <article className="glass-card p-3.5 mb-2.5 shrink-0">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-[13px] font-bold text-white/95 tracking-tight">2 · Scegli il beat</h2>
          <button
            type="button"
            onClick={() => switchTab('library')}
            className="text-[11px] font-bold text-[#FACC15] hover:underline pressable"
          >
            Cambia
          </button>
        </div>

        <div className="flex items-center gap-3 mb-2">
          <div
            className="w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center shadow-lg border border-white/15"
            style={{ background: beat.grad }}
          />
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-extrabold truncate leading-tight">{beat.title}</div>
            <div className="text-[12px] text-white/65 truncate">{beat.artist}</div>
            <div className="flex items-center gap-1.5 mt-1">
              <span className="tabular text-[10px] font-black px-2 py-0.5 rounded-full bg-[#FACC15]/20 text-[#FACC15] border border-[#FACC15]/30">
                {beat.bpm} BPM
              </span>
              <span className="text-[10px] font-semibold text-white/60 truncate">{beat.genre}</span>
            </div>
          </div>
        </div>

        {/* Progress bar interattiva */}
        <div className="mb-1.5">
          <input
            type="range"
            min={0}
            max={beat.duration}
            value={previewTime}
            onChange={(e) => seekPreview(Number(e.target.value))}
            className="ios-slider"
            aria-label="Posizione anteprima beat"
          />
          <div className="flex justify-between text-[10px] font-semibold text-white/60 tabular mt-1">
            <span>{fmtTime(previewTime)}</span>
            <span>{fmtTime(beat.duration)}</span>
          </div>
        </div>

        {/* Controlli anteprima */}
        <div className="flex items-center justify-between px-1">
          <button
            type="button"
            onClick={toggleShuffle}
            className={`pressable w-8 h-8 rounded-full flex items-center justify-center ${
              shuffleOn ? 'text-[#FACC15]' : 'text-white/55'
            }`}
            aria-label="Shuffle"
          >
            <Shuffle size={16} />
          </button>
          <button
            type="button"
            onClick={() => stepBeat(-1)}
            className="pressable w-9 h-9 rounded-full bg-white/10 flex items-center justify-center"
            aria-label="Beat precedente"
          >
            <SkipBack size={16} fill="currentColor" strokeWidth={0} />
          </button>
          <button
            type="button"
            onClick={() => setPreviewPlaying(!previewPlaying)}
            className="pressable w-10 h-10 rounded-full bg-white text-[#1A103D] flex items-center justify-center shadow-lg"
            aria-label={previewPlaying ? 'Pausa anteprima' : 'Ascolta anteprima'}
          >
            {previewPlaying ? (
              <Pause size={18} fill="currentColor" strokeWidth={0} />
            ) : (
              <Play size={18} fill="currentColor" strokeWidth={0} className="ml-0.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => stepBeat(1)}
            className="pressable w-9 h-9 rounded-full bg-white/10 flex items-center justify-center"
            aria-label="Beat successivo"
          >
            <SkipForward size={16} fill="currentColor" strokeWidth={0} />
          </button>
          <button
            type="button"
            onClick={toggleRepeat}
            className={`pressable w-8 h-8 rounded-full flex items-center justify-center ${
              repeatOn ? 'text-[#FACC15]' : 'text-white/55'
            }`}
            aria-label="Repeat"
          >
            <Repeat size={16} />
          </button>
        </div>
      </article>

      {/* Pillola stato rapido REC + Audio */}
      <div className="flex items-center justify-between gap-2 px-1 shrink-0">
        <button
          type="button"
          onClick={toggleRec}
          className="pressable flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl bg-white/10 border border-white/15 text-[11px] font-bold"
        >
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              recEnabled ? 'bg-[#FF3B5C] rec-dot-pulse' : 'bg-white/40'
            }`}
          />
          <span>
            {recEnabled
              ? `Fotocamera REC: ON (${recLayout === 'split' ? 'Split-Screen' : 'Full Cam'})`
              : 'Fotocamera REC: OFF'}
          </span>
        </button>

        {recEnabled && (
          <button
            type="button"
            onClick={() => setOpenSheet('settings')}
            className="pressable py-2.5 px-3 rounded-2xl bg-white/10 border border-white/15 text-[11px] font-bold text-[#FACC15]"
          >
            Imposta audio
          </button>
        )}
      </div>
    </section>
  );
};
