import React from 'react';
import { Copy, ExternalLink, X } from 'lucide-react';
import { useAppStore } from '../../state/useAppStore';

export const DriveSheet: React.FC = () => {
  const openSheet = useAppStore((s) => s.openSheet);
  const setOpenSheet = useAppStore((s) => s.setOpenSheet);
  const driveUrl = useAppStore((s) => s.driveUrl);
  const showToast = useAppStore((s) => s.showToast);

  const isOpen = openSheet === 'drive';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(driveUrl);
      showToast('Link Drive copiato');
    } catch {
      showToast('Link pronto da copiare');
    }
  };

  return (
    <aside className={`sheet-panel ${isOpen ? 'open' : ''}`} aria-label="Libreria Drive">
      <div className="w-10 h-1 rounded-full bg-white/30 mx-auto mt-2.5 mb-2 shrink-0" />
      <div className="flex items-center justify-between px-5 pb-3 border-b border-white/10 shrink-0">
        <h2 className="text-[17px] font-black">Libreria Google Drive</h2>
        <button
          type="button"
          onClick={() => setOpenSheet(null)}
          className="pressable w-8 h-8 rounded-full bg-white/12 flex items-center justify-center"
          aria-label="Chiudi"
        >
          <X size={16} />
        </button>
      </div>

      <div className="p-5 space-y-4 pb-10">
        <p className="text-[13px] text-white/80 leading-relaxed">
          Ascolta l&apos;anteprima delle strumentali direttamente su Google Drive → scarica quella
          che preferisci nell&apos;app <b>File</b> del tuo iPhone → premi <b>+ Importa</b> nella
          Libreria Beat.
        </p>

        <div className="p-3 rounded-xl bg-black/25 border border-white/15 text-[11px] break-all text-[#53C4FF]">
          {driveUrl}
        </div>

        <a
          href={driveUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="pressable btn-gold w-full py-3 rounded-full text-[13px] flex items-center justify-center gap-2"
        >
          <ExternalLink size={16} />
          <span>Apri cartella Drive</span>
        </a>

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="pressable w-full py-2.5 rounded-full bg-white/12 border border-white/15 text-[12px] font-bold flex items-center justify-center gap-2"
        >
          <Copy size={14} />
          <span>Copia link cartella Drive</span>
        </button>
      </div>
    </aside>
  );
};
