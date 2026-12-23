import React from 'react';
import { LayoutGrid, Music, Play, SlidersHorizontal, Video } from 'lucide-react';
import { useAppStore } from '../../state/useAppStore';

export const LiquidGlassNav: React.FC = () => {
  const activeTab = useAppStore((s) => s.activeTab);
  const activeView = useAppStore((s) => s.activeView);
  const recEnabled = useAppStore((s) => s.recEnabled);
  const switchTab = useAppStore((s) => s.switchTab);
  const toggleRec = useAppStore((s) => s.toggleRec);
  const startStage = useAppStore((s) => s.startStage);

  const isHidden = activeView === 'stage' || activeView === 'post';
  const dropIndex = activeTab === 'library' ? 0 : activeTab === 'setup' ? 1 : 4;

  return (
    <nav
      className={`liquid-glass-nav ${isHidden ? 'nav-hidden' : ''}`}
      aria-label="Navigazione principale"
    >
      <div
        className="liquid-glass-drop"
        style={{ transform: `translateX(${dropIndex * 100}%)` }}
      />

      <button
        type="button"
        onClick={() => switchTab('library')}
        className={`pressable relative z-10 flex flex-col items-center justify-center gap-0.5 ${
          activeTab === 'library' ? 'text-white' : 'text-white/70'
        }`}
      >
        <Music size={19} strokeWidth={2.1} />
        <span className="text-[10px] font-bold">Beat</span>
      </button>

      <button
        type="button"
        onClick={() => switchTab('setup')}
        className={`pressable relative z-10 flex flex-col items-center justify-center gap-0.5 ${
          activeTab === 'setup' ? 'text-white' : 'text-white/70'
        }`}
      >
        <LayoutGrid size={19} strokeWidth={2.1} />
        <span className="text-[10px] font-bold">Gioca</span>
      </button>

      <button
        type="button"
        onClick={() => startStage(false)}
        className="nav-play-btn"
        aria-label="Avvia partita"
      >
        <Play size={26} fill="currentColor" strokeWidth={0} className="ml-0.5" />
      </button>

      <button
        type="button"
        onClick={toggleRec}
        className={`pressable relative z-10 flex flex-col items-center justify-center gap-0.5 ${
          recEnabled ? 'text-[#FF6B93]' : 'text-white/70'
        }`}
      >
        <div className="relative">
          <Video size={19} strokeWidth={2} />
          {recEnabled && (
            <span className="absolute -top-0.5 -right-1 w-2.5 h-2.5 rounded-full bg-[#FF3B5C] ring-2 ring-[#241463] rec-dot-pulse" />
          )}
        </div>
        <span className="text-[10px] font-bold">{recEnabled ? 'REC ON' : 'REC'}</span>
      </button>

      <button
        type="button"
        onClick={() => switchTab('settings')}
        className="pressable relative z-10 flex flex-col items-center justify-center gap-0.5 text-white/70"
      >
        <SlidersHorizontal size={19} strokeWidth={2} />
        <span className="text-[10px] font-bold">Opzioni</span>
      </button>
    </nav>
  );
};
