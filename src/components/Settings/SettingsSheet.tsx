import React, { useState } from 'react';
import { ExternalLink, RotateCcw, Trash2, X } from 'lucide-react';
import { DRIVE_LIBRARY_URL } from '../../config';
import { useAppStore } from '../../state/useAppStore';

export const SettingsSheet: React.FC = () => {
  const openSheet = useAppStore((s) => s.openSheet);
  const setOpenSheet = useAppStore((s) => s.setOpenSheet);

  const audioProfile = useAppStore((s) => s.audioProfile);
  const setAudioProfile = useAppStore((s) => s.setAudioProfile);
  const micOnlyNatural = useAppStore((s) => s.micOnlyNatural);
  const setMicOnlyNatural = useAppStore((s) => s.setMicOnlyNatural);
  const beatRecVol = useAppStore((s) => s.beatRecVol);
  const setBeatRecVol = useAppStore((s) => s.setBeatRecVol);
  const voiceRecVol = useAppStore((s) => s.voiceRecVol);
  const setVoiceRecVol = useAppStore((s) => s.setVoiceRecVol);
  const ballLagMs = useAppStore((s) => s.ballLagMs);
  const setBallLagMs = useAppStore((s) => s.setBallLagMs);
  const micLagMs = useAppStore((s) => s.micLagMs);
  const setMicLagMs = useAppStore((s) => s.setMicLagMs);
  const autoHalfTime = useAppStore((s) => s.autoHalfTime);
  const setAutoHalfTime = useAppStore((s) => s.setAutoHalfTime);
  const autoHalfThreshold = useAppStore((s) => s.autoHalfThreshold);
  const setAutoHalfThreshold = useAppStore((s) => s.setAutoHalfThreshold);
  const countInBars = useAppStore((s) => s.countInBars);
  const setCountInBars = useAppStore((s) => s.setCountInBars);
  const driveUrl = useAppStore((s) => s.driveUrl);
  const setDriveUrl = useAppStore((s) => s.setDriveUrl);
  const storageInfo = useAppStore((s) => s.storageInfo);
  const clearAllLocalBeats = useAppStore((s) => s.clearAllLocalBeats);
  const resetCalibrationDefaults = useAppStore((s) => s.resetCalibrationDefaults);

  const [confirmClear, setConfirmClear] = useState(false);

  const isOpen = openSheet === 'settings';
  const localMb = ((storageInfo?.localBeatsBytes ?? 0) / (1024 * 1024)).toFixed(1);
  const usedMb = ((storageInfo?.usedBytes ?? 0) / (1024 * 1024)).toFixed(1);
  const barPct =
    storageInfo && storageInfo.quotaBytes > 0
      ? Math.min(100, Math.max(2, (storageInfo.usedBytes / storageInfo.quotaBytes) * 100))
      : 4;

  const isCustomDrive = driveUrl.trim() !== '' && driveUrl !== DRIVE_LIBRARY_URL;
  const activeProfileLabel = micOnlyNatural
    ? 'Solo Mic Naturale'
    : audioProfile === 'speaker'
      ? 'Solo iPhone / Speaker'
      : 'Cuffie / AirPods';

  const nudgeBallLag = (delta: number) => {
    setBallLagMs(Math.max(-200, Math.min(200, ballLagMs + delta)));
  };

  const nudgeMicLag = (delta: number) => {
    setMicLagMs(Math.max(0, Math.min(120, micLagMs + delta)));
  };

  const handleClearCache = async () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    await clearAllLocalBeats();
    setConfirmClear(false);
  };

  return (
    <aside className={`sheet-panel ${isOpen ? 'open' : ''}`} aria-label="Impostazioni">
      <div className="w-10 h-1 rounded-full bg-white/30 mx-auto mt-2.5 mb-2 shrink-0" />
      <div className="flex items-center justify-between px-5 pb-3 border-b border-white/10 shrink-0">
        <div>
          <h2 className="text-[17px] font-black leading-tight">Opzioni &amp; Audio</h2>
          <div className="text-[10px] font-bold text-[#FACC15]">
            Profilo attivo: {activeProfileLabel}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setConfirmClear(false);
            setOpenSheet(null);
          }}
          className="pressable w-8 h-8 rounded-full bg-white/12 flex items-center justify-center"
          aria-label="Chiudi"
        >
          <X size={16} />
        </button>
      </div>

      <div className="overflow-y-auto no-scrollbar p-5 space-y-5 pb-10">
        {/* Profilo Audio */}
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-white/60 mb-2">
            Profilo audio registrazione
          </div>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setAudioProfile('speaker')}
              className={`w-full text-left p-3 rounded-2xl border transition-colors ${
                audioProfile === 'speaker'
                  ? 'bg-[#FACC15]/16 border-[#FACC15]/60'
                  : 'bg-white/8 border-white/12'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-extrabold">Solo iPhone / Speaker</span>
                <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-[#FACC15] text-[#1A103D]">
                  PREDEFINITO
                </span>
              </div>
              <p className="text-[11px] text-white/70 mt-1">
                Echo Cancellation ON · High-Pass 80 Hz · Beat digitale {beatRecVol}% · Voce boost{' '}
                {voiceRecVol}%.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setAudioProfile('headphones')}
              className={`w-full text-left p-3 rounded-2xl border transition-colors ${
                audioProfile === 'headphones'
                  ? 'bg-[#FACC15]/16 border-[#FACC15]/60'
                  : 'bg-white/8 border-white/12'
              }`}
            >
              <div className="text-[13px] font-extrabold">Cuffie / AirPods</div>
              <p className="text-[11px] text-white/65 mt-1">
                Elaborazione mic disattivata · Voce naturale isolata.
              </p>
            </button>
          </div>

          <label className="flex items-center justify-between mt-3 px-1 cursor-pointer">
            <div>
              <div className="text-[12px] font-bold">Solo Mic Naturale (Backup)</div>
              <div className="text-[10px] text-white/60">
                Cattura solo microfono con compressore e limiter
              </div>
            </div>
            <input
              type="checkbox"
              checked={micOnlyNatural}
              onChange={(e) => setMicOnlyNatural(e.target.checked)}
              className="w-5 h-5 accent-[#FACC15]"
            />
          </label>
        </div>

        {/* Calibrazione rapida syncLagMs / micLagMs */}
        <div className="p-3.5 rounded-2xl bg-white/8 border border-white/12 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-white/65">
              Calibrazione rapida lag
            </span>
            <button
              type="button"
              onClick={resetCalibrationDefaults}
              className="pressable inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/12 text-[10px] font-bold text-[#FACC15]"
            >
              <RotateCcw size={11} />
              <span>Reset default</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-black/22 border border-white/10 p-2.5">
              <div className="text-[10px] font-bold text-white/60">Pallina / Beat</div>
              <div className="tabular text-[15px] font-black text-[#FACC15] my-0.5">
                {ballLagMs} ms
              </div>
              <div className="grid grid-cols-2 gap-1.5 mt-1.5">
                <button
                  type="button"
                  onClick={() => nudgeBallLag(-10)}
                  className="pressable py-1 rounded-lg bg-white/12 text-[10px] font-black tabular"
                >
                  -10
                </button>
                <button
                  type="button"
                  onClick={() => nudgeBallLag(10)}
                  className="pressable py-1 rounded-lg bg-white/12 text-[10px] font-black tabular"
                >
                  +10
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-black/22 border border-white/10 p-2.5">
              <div className="text-[10px] font-bold text-white/60">Voce / Beat (mic)</div>
              <div className="tabular text-[15px] font-black text-[#FACC15] my-0.5">
                {micLagMs} ms
              </div>
              <div className="grid grid-cols-2 gap-1.5 mt-1.5">
                <button
                  type="button"
                  onClick={() => nudgeMicLag(-10)}
                  className="pressable py-1 rounded-lg bg-white/12 text-[10px] font-black tabular"
                >
                  -10
                </button>
                <button
                  type="button"
                  onClick={() => nudgeMicLag(10)}
                  className="pressable py-1 rounded-lg bg-white/12 text-[10px] font-black tabular"
                >
                  +10
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Slider Volumi & Latenze */}
        <div className="space-y-3.5">
          <div>
            <div className="flex justify-between text-[12px] font-bold mb-1">
              <span>Volume Base nel video</span>
              <span className="tabular text-[#FACC15]">{beatRecVol}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={beatRecVol}
              onChange={(e) => setBeatRecVol(Number(e.target.value))}
              className="ios-slider"
            />
          </div>

          <div>
            <div className="flex justify-between text-[12px] font-bold mb-1">
              <span>Volume Voce nel video</span>
              <span className="tabular text-[#FACC15]">{voiceRecVol}%</span>
            </div>
            <input
              type="range"
              min={80}
              max={200}
              value={voiceRecVol}
              onChange={(e) => setVoiceRecVol(Number(e.target.value))}
              className="ios-slider"
            />
          </div>

          <div>
            <div className="flex justify-between text-[12px] font-bold mb-1">
              <span>Ball Sync Lag (fine)</span>
              <span className="tabular text-[#FACC15]">{ballLagMs} ms</span>
            </div>
            <input
              type="range"
              min={-200}
              max={200}
              step={5}
              value={ballLagMs}
              onChange={(e) => setBallLagMs(Number(e.target.value))}
              className="ios-slider"
            />
          </div>

          <div>
            <div className="flex justify-between text-[12px] font-bold mb-1">
              <span>Mic Lag (fase)</span>
              <span className="tabular text-[#FACC15]">{micLagMs} ms</span>
            </div>
            <input
              type="range"
              min={0}
              max={120}
              step={5}
              value={micLagMs}
              onChange={(e) => setMicLagMs(Number(e.target.value))}
              className="ios-slider"
            />
          </div>

          <div>
            <div className="flex justify-between text-[12px] font-bold mb-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoHalfTime}
                  onChange={(e) => setAutoHalfTime(e.target.checked)}
                  className="accent-[#FACC15]"
                />
                Auto Half-Time sopra
              </label>
              <span className="tabular text-[#FACC15]">{autoHalfThreshold} BPM</span>
            </div>
            <input
              type="range"
              min={110}
              max={150}
              value={autoHalfThreshold}
              onChange={(e) => setAutoHalfThreshold(Number(e.target.value))}
              className="ios-slider"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[12px] font-bold">Count-in iniziale</span>
            <div className="flex gap-1.5">
              {[1, 2, 3].map((ci) => (
                <button
                  key={ci}
                  type="button"
                  onClick={() => setCountInBars(ci)}
                  className={`px-3 py-1 rounded-full text-[11px] ${
                    countInBars === ci
                      ? 'font-extrabold bg-[#FACC15] text-[#1A103D]'
                      : 'font-bold bg-white/10'
                  }`}
                >
                  {ci}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Drive & Storage */}
        <div className="p-3.5 rounded-2xl bg-white/8 border border-white/12 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-white/60">
              Link Cartella Google Drive
            </span>
            <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-white/75">
              {isCustomDrive ? 'Personalizzato' : 'Default config'}
            </span>
          </div>

          <div className="flex gap-2">
            <input
              type="url"
              value={driveUrl}
              onChange={(e) => setDriveUrl(e.target.value)}
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-black/25 border border-white/15 text-[11px] outline-none"
            />
            <a
              href={driveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="pressable shrink-0 px-3 py-2 rounded-xl bg-[#53C4FF]/20 border border-[#53C4FF]/40 text-[#53C4FF] flex items-center justify-center"
              aria-label="Apri cartella Google Drive"
            >
              <ExternalLink size={15} />
            </a>
          </div>

          <div className="flex justify-between text-[11px] font-bold pt-1">
            <span>Spazio locale IndexedDB</span>
            <span className="tabular text-[#FACC15]">
              {storageInfo
                ? `${localMb} MB beat (${storageInfo.localBeatsCount}) · ${usedMb} MB tot`
                : 'Calcolo...'}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div className="h-full bg-[#FACC15] rounded-full" style={{ width: `${barPct}%` }} />
          </div>
          <p className="text-[10px] text-white/60 leading-snug">
            {storageInfo?.persisted
              ? 'Storage persistente attivo: iOS protegge le basi salvate localmente.'
              : "Installa l'app su Schermata Home per proteggere le tracce salvate su iOS."}
          </p>

          {(storageInfo?.localBeatsCount ?? 0) > 0 && (
            <div className="pt-1 flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleClearCache()}
                className={`pressable flex-1 py-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 border ${
                  confirmClear
                    ? 'bg-[#FF3B5C] border-[#FF6B93] text-white'
                    : 'bg-white/8 border-white/15 text-[#FF6B93]'
                }`}
              >
                <Trash2 size={13} />
                <span>
                  {confirmClear
                    ? 'Conferma: elimina tutti i beat importati'
                    : 'Svuota cache beat importati'}
                </span>
              </button>
              {confirmClear && (
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="pressable px-3 py-2 rounded-xl bg-white/12 text-[11px] font-bold"
                >
                  Annulla
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
