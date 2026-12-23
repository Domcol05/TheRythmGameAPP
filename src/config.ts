/**
 * Configurazione centrale di The Rhyme Game.
 * Aggiorna DRIVE_LIBRARY_URL con il link della tua cartella Google Drive
 * contenente le basi audio (solo link esterno: nessun fetch diretto o Apps Script).
 */
export const DRIVE_LIBRARY_URL =
  'https://drive.google.com/drive/folders/11jMWLhxJsEuuuftZv97wdZyE20LQXLjm?usp=sharing';

export const APP_CONFIG = {
  appName: 'The Rhyme Game',
  locale: 'it',
  defaultDurationBars: 32,
  defaultCountInBars: 3,
  defaultAutoHalfThreshold: 125,
  defaultBeatRecVol: 40,
  defaultVoiceRecVol: 150,
  defaultMicLagMs: 35,
  defaultSyncLagMs: 0,
  canvasWidth: 720,
  canvasHeight: 1280,
  canvasFps: 30,
  stageSplitCameraRatio: 0.34,
} as const;
