import React, { useState } from 'react';
import { shareOrDownloadVideo } from '../../core/videoRecorder';
import { selectActiveBeat, selectEffectiveBpm, useAppStore } from '../../state/useAppStore';

export const PostSessionView: React.FC = () => {
  const activeView = useAppStore((s) => s.activeView);
  const beat = useAppStore(selectActiveBeat);
  const sessionBars = useAppStore((s) => s.sessionBars);
  const effectiveBpm = useAppStore(selectEffectiveBpm);
  const scheme = useAppStore((s) => s.scheme);
  const recEnabled = useAppStore((s) => s.recEnabled);
  const micOnlyNatural = useAppStore((s) => s.micOnlyNatural);
  const beatRecVol = useAppStore((s) => s.beatRecVol);
  const voiceRecVol = useAppStore((s) => s.voiceRecVol);
  const recordedVideo = useAppStore((s) => s.recordedVideo);

  const startStage = useAppStore((s) => s.startStage);
  const switchTab = useAppStore((s) => s.switchTab);
  const clearRecordedVideo = useAppStore((s) => s.clearRecordedVideo);
  const showToast = useAppStore((s) => s.showToast);

  const [exporting, setExporting] = useState(false);

  const handleShare = async () => {
    if (!recordedVideo) {
      showToast('Nessun video registrato disponibile');
      return;
    }
    setExporting(true);
    try {
      const outcome = await shareOrDownloadVideo(recordedVideo, beat.title);
      if (outcome === 'shared') {
        showToast('Video pronto per il salvataggio su iOS!');
      } else if (outcome === 'downloaded') {
        showToast(`Download avviato (.${recordedVideo.extension})`);
      }
    } catch {
      showToast('Errore durante export video');
    } finally {
      setExporting(false);
    }
  };

  const handleDiscard = () => {
    clearRecordedVideo();
    switchTab('setup');
    showToast('Registrazione scartata');
  };

  const sizeMb = recordedVideo ? (recordedVideo.blob.size / (1024 * 1024)).toFixed(1) : null;

  return (
    <section
      className={`view-layer px-4 overflow-y-auto no-scrollbar items-center justify-center ${
        activeView !== 'post' ? 'hidden-view' : ''
      }`}
      style={{
        paddingTop: 'max(18px, calc(env(safe-area-inset-top, 0px) + 12px))',
        paddingBottom: 'max(24px, calc(env(safe-area-inset-bottom, 0px) + 12px))',
      }}
    >
      <div className="glass-card w-full p-5 text-center">
        <div className="text-[11px] font-black uppercase tracking-[0.14em] text-[#FACC15] mb-1">
          Sessione completata
        </div>
        <h2 className="text-[22px] font-black mb-4">Ottimo freestyle!</h2>

        {/* Anteprima reale 9:16 se REC attivo */}
        {recEnabled && (
          <div className="mx-auto w-[180px] h-[300px] rounded-2xl overflow-hidden border border-white/25 shadow-2xl mb-4 flex flex-col bg-[#1b0e4f] relative">
            {recordedVideo ? (
              <>
                <video
                  src={recordedVideo.url}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full h-full object-cover bg-black"
                />
                <span className="pointer-events-none absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/60 text-[8px] font-bold">
                  9:16 · {recordedVideo.extension.toUpperCase()}
                  {sizeMb ? ` · ${sizeMb} MB` : ''}
                </span>
              </>
            ) : (
              <>
                <div
                  className="h-[36%] relative flex items-center justify-center"
                  style={{ background: 'radial-gradient(circle at 50% 40%, #5b32a8, #1a0d3a)' }}
                >
                  <div className="w-10 h-10 rounded-full bg-white/20" />
                  <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/50 text-[8px] font-bold">
                    9:16
                  </span>
                </div>
                <div className="flex-1 bg-gradient-to-b from-[#5432D6] to-[#2B1483] p-2.5 flex flex-col justify-center gap-1.5">
                  <div className="text-[10px] font-bold text-white/80">
                    Nessun file video catturato
                  </div>
                  <div className="mt-1 text-[8px] font-extrabold text-white/85 bg-black/30 rounded-full py-0.5 px-2">
                    {micOnlyNatural
                      ? 'Audio Mix: Solo Mic Naturale'
                      : `Voce ${voiceRecVol}% / Beat ${beatRecVol}%`}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* Riepilogo numeri */}
        <div className="grid grid-cols-3 gap-2 mb-5">
          <div className="rounded-2xl bg-white/8 border border-white/10 py-2.5">
            <div className="tabular text-[18px] font-black text-[#FACC15]">
              {sessionBars.length}
            </div>
            <div className="text-[10px] font-semibold text-white/60">Barre</div>
          </div>
          <div className="rounded-2xl bg-white/8 border border-white/10 py-2.5">
            <div className="tabular text-[18px] font-black">{Math.round(effectiveBpm)}</div>
            <div className="text-[10px] font-semibold text-white/60">BPM</div>
          </div>
          <div className="rounded-2xl bg-white/8 border border-white/10 py-2.5">
            <div className="text-[18px] font-black">{scheme === 'NONE' ? 'Libero' : scheme}</div>
            <div className="text-[10px] font-semibold text-white/60">Schema</div>
          </div>
        </div>

        <div className="space-y-2.5">
          {recEnabled && recordedVideo ? (
            <>
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleShare()}
                className="pressable btn-gold w-full py-3 rounded-full text-[13px] disabled:opacity-60"
              >
                {exporting ? 'Preparazione...' : 'Salva / Condividi video'}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => startStage(true)}
                  className="pressable py-2.5 rounded-full bg-white/12 border border-white/15 text-[12px] font-bold"
                >
                  Riprova
                </button>
                <button
                  type="button"
                  onClick={handleDiscard}
                  className="pressable py-2.5 rounded-full bg-white/8 border border-white/15 text-[12px] font-bold text-[#FF6B93]"
                >
                  Scarta
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => startStage(true)}
                className="pressable btn-gold w-full py-3 rounded-full text-[13px]"
              >
                Riprova stesse parole
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => startStage(false)}
                  className="pressable py-2.5 rounded-full bg-white/12 border border-white/15 text-[12px] font-bold"
                >
                  Nuove rime
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('setup')}
                  className="pressable py-2.5 rounded-full bg-white/12 border border-white/15 text-[12px] font-bold"
                >
                  Cambia beat
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
