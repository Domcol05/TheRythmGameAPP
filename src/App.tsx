import { useEffect } from 'react';
import { DeviceShell } from './components/Layout/DeviceShell';
import { LiquidGlassNav } from './components/Layout/LiquidGlassNav';
import { Toast } from './components/Layout/Toast';
import { DriveSheet } from './components/Library/DriveSheet';
import { ImportBeatSheet } from './components/Library/ImportBeatSheet';
import { LibraryView } from './components/Library/LibraryView';
import { SettingsSheet } from './components/Settings/SettingsSheet';
import { SetupView } from './components/Setup/SetupView';
import { PostSessionView } from './components/Stage/PostSessionView';
import { StageView } from './components/Stage/StageView';
import { useAppStore } from './state/useAppStore';

export function App() {
  const openSheet = useAppStore((s) => s.openSheet);
  const setOpenSheet = useAppStore((s) => s.setOpenSheet);
  const bootstrap = useAppStore((s) => s.bootstrap);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  return (
    <DeviceShell>
      <Toast />

      {/* Viste principali con transizioni GPU */}
      <SetupView />
      <LibraryView />
      <StageView />
      <PostSessionView />

      {/* Capsula unica Liquid Glass */}
      <LiquidGlassNav />

      {/* Backdrop comune e Sheet modali */}
      <div
        className={`sheet-backdrop ${openSheet ? 'open' : ''}`}
        onClick={() => setOpenSheet(null)}
      />
      <SettingsSheet />
      <DriveSheet />
      <ImportBeatSheet />
    </DeviceShell>
  );
}

export default App;
