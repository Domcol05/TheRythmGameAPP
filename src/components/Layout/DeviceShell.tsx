import React from 'react';
import { useAppStore } from '../../state/useAppStore';

interface DeviceShellProps {
  children: React.ReactNode;
}

export const DeviceShell: React.FC<DeviceShellProps> = ({ children }) => {
  const frameMode = useAppStore((s) => s.frameMode);
  const setFrameMode = useAppStore((s) => s.setFrameMode);

  return (
    <>
      {/* Switcher esterno Desktop (Cornice iPhone vs Espanso) */}
      <div className="frame-switcher" role="group" aria-label="Modalità vista desktop">
        <button
          type="button"
          onClick={() => setFrameMode('framed')}
          className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
            frameMode === 'framed'
              ? 'bg-[#FACC15] text-[#1A103D] font-bold'
              : 'text-white/75 hover:text-white'
          }`}
        >
          Cornice iPhone
        </button>
        <button
          type="button"
          onClick={() => setFrameMode('expanded')}
          className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
            frameMode === 'expanded'
              ? 'bg-[#FACC15] text-[#1A103D] font-bold'
              : 'text-white/75 hover:text-white'
          }`}
        >
          Espanso
        </button>
      </div>

      <div className={`outer-stage ${frameMode}`}>
        <div className="device-shell">
          {/* Chrome iOS Desktop (solo cornice) */}
          <div className="ios-chrome-top">
            <span className="tabular">17:30</span>
            <div className="dynamic-island" />
            <div className="flex items-center gap-1.5">
              <svg width="16" height="11" viewBox="0 0 16 11" fill="currentColor">
                <rect x="0" y="7" width="3" height="4" rx="1" />
                <rect x="4.3" y="5" width="3" height="6" rx="1" />
                <rect x="8.6" y="2.5" width="3" height="8.5" rx="1" />
                <rect x="13" y="0" width="3" height="11" rx="1" />
              </svg>
              <svg
                width="14"
                height="11"
                viewBox="0 0 15 11"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              >
                <path d="M1 4.2a9 9 0 0113 0M3.5 6.8a5.5 5.5 0 018 0" />
                <circle cx="7.5" cy="9.4" r="1.2" fill="currentColor" stroke="none" />
              </svg>
              <div className="w-6 h-3 rounded-[4px] border border-white/60 p-[1.5px] flex items-center">
                <div className="w-4 h-full rounded-[2px] bg-white" />
              </div>
            </div>
          </div>

          <div
            className="app-viewport relative w-full h-full overflow-hidden"
            style={{
              paddingTop:
                frameMode === 'framed'
                  ? undefined
                  : 'max(14px, calc(env(safe-area-inset-top, 0px) + 12px))',
              paddingBottom:
                frameMode === 'framed'
                  ? undefined
                  : 'env(safe-area-inset-bottom, 0px)',
            }}
          >
            {children}
          </div>

          <div className="ios-home-indicator" />
        </div>
      </div>
    </>
  );
};
