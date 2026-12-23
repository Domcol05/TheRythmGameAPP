import { create } from 'zustand';
import { APP_CONFIG, DRIVE_LIBRARY_URL } from '../config';
import { beatAudioPlayer } from '../core/beatAudioPlayer';
import { generateSessionBars } from '../core/rhymeEngine';
import type { RecordedVideoResult } from '../core/videoRecorder';
import {
  clearAllLocalBeats as clearLocalBeatsDb,
  deleteLocalBeat,
  getAllLocalBeats,
  getStorageInfo,
  loadSettings,
  requestPersistentStorage,
  saveLocalBeat,
  saveSettings,
  updateLocalBeatFav,
  type StorageEstimateInfo,
  type StoredBeat,
} from '../storage/db';
import type {
  AppTab,
  AppView,
  AudioProfile,
  BeatItem,
  BeatsManifest,
  FillMode,
  LibraryFilter,
  LibrarySort,
  RecLayout,
  RhymeScheme,
  SessionBar,
  SheetId,
} from '../types';

const FALLBACK_BEATS: BeatItem[] = [
  {
    id: 'b1',
    title: 'Florentine',
    artist: 'Bizzle Beats',
    bpm: 89,
    offset: 16,
    duration: 156,
    genre: 'Chill Boom Bap',
    filterTag: 'Boom Bap',
    source: 'default',
    fav: true,
    grad: 'linear-gradient(135deg,#FF9F24,#6A42F4)',
    audioUrl: '/beats/florentine.mp3',
  },
  {
    id: 'b2',
    title: 'Roses',
    artist: 'Bizzle Beats',
    bpm: 88,
    offset: 8,
    duration: 142,
    genre: 'Boom Bap',
    filterTag: 'Boom Bap',
    source: 'default',
    fav: false,
    grad: 'linear-gradient(135deg,#FF6B93,#3D1FA8)',
    audioUrl: '/beats/roses.mp3',
  },
  {
    id: 'b3',
    title: 'Midnight Napoli',
    artist: 'Studio Sud',
    bpm: 94,
    offset: 12,
    duration: 168,
    genre: 'Boom Bap',
    filterTag: 'Boom Bap',
    source: 'default',
    fav: true,
    grad: 'linear-gradient(135deg,#53C4FF,#251278)',
    audioUrl: '/beats/midnight-napoli.mp3',
  },
  {
    id: 'b4',
    title: 'Trap Vicoli',
    artist: 'Killa Beats',
    bpm: 138,
    offset: 10,
    duration: 150,
    genre: 'Trap',
    filterTag: 'Trap',
    source: 'default',
    fav: false,
    grad: 'linear-gradient(135deg,#4ADE80,#1D1247)',
    audioUrl: '/beats/trap-vicoli.mp3',
  },
  {
    id: 'b5',
    title: 'Breeze 84',
    artist: 'LoFi Wave',
    bpm: 84,
    offset: 4,
    duration: 134,
    genre: 'Chill',
    filterTag: 'Chill',
    source: 'default',
    fav: false,
    grad: 'linear-gradient(135deg,#FACC15,#5A30E2)',
    audioUrl: '/beats/breeze-84.mp3',
  },
];

let toastTimer: ReturnType<typeof setTimeout> | null = null;

function storedToBeatItem(row: StoredBeat): BeatItem {
  return {
    id: row.id,
    title: row.title,
    artist: row.artist,
    bpm: row.bpm,
    offset: row.offset,
    duration: row.duration,
    genre: row.genre,
    filterTag: row.filterTag,
    source: 'local',
    fav: row.fav,
    grad: row.grad,
  };
}

interface AppState {
  // UI Navigation
  frameMode: 'framed' | 'expanded';
  activeTab: AppTab;
  activeView: AppView;
  openSheet: SheetId;
  toastMessage: string | null;

  // Setup configuration
  packIdx: number;
  scheme: RhymeScheme;
  fillMode: FillMode;
  durationBars: number;

  // Beats library
  beats: BeatItem[];
  activeBeatId: string;
  libFilter: LibraryFilter;
  libSort: LibrarySort;
  searchQuery: string;
  previewPlaying: boolean;
  previewTime: number;
  shuffleOn: boolean;
  repeatOn: boolean;

  // Stage & Recording options
  recEnabled: boolean;
  recLayout: RecLayout;
  halfTimeManual: boolean;
  autoHalfTime: boolean;
  autoHalfThreshold: number;
  countInBars: number;
  metronomeOn: boolean;
  sessionBars: SessionBar[];
  recordedVideo: RecordedVideoResult | null;

  // Audio & Sync Settings
  audioProfile: AudioProfile;
  micOnlyNatural: boolean;
  beatRecVol: number;
  voiceRecVol: number;
  ballLagMs: number;
  micLagMs: number;
  driveUrl: string;
  storageInfo: StorageEstimateInfo | null;

  // Actions
  bootstrap: () => Promise<void>;
  refreshStorageInfo: () => Promise<void>;

  setFrameMode: (mode: 'framed' | 'expanded') => void;
  switchTab: (tab: AppTab) => void;
  setOpenSheet: (sheet: SheetId) => void;
  showToast: (msg: string) => void;

  setPackIdx: (idx: number) => void;
  setScheme: (scheme: RhymeScheme) => void;
  setFillMode: (mode: FillMode) => void;
  setDurationBars: (bars: number) => void;

  setActiveBeatId: (id: string) => void;
  toggleFavBeat: (id: string) => void;
  addLocalBeat: (beat: StoredBeat) => Promise<void>;
  removeLocalBeat: (id: string) => Promise<void>;
  clearAllLocalBeats: () => Promise<void>;
  resetCalibrationDefaults: () => void;
  setLibFilter: (filter: LibraryFilter) => void;
  cycleLibSort: () => void;
  setSearchQuery: (q: string) => void;
  setPreviewPlaying: (playing: boolean) => void;
  setPreviewTime: (sec: number) => void;
  seekPreview: (sec: number) => void;
  stepBeat: (delta: number) => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;

  toggleRec: () => void;
  toggleRecLayout: () => void;
  toggleHalfTimeManual: () => void;
  setAutoHalfTime: (on: boolean) => void;
  setAutoHalfThreshold: (bpm: number) => void;
  setCountInBars: (bars: number) => void;
  toggleMetronome: () => void;

  startStage: (reuseWords?: boolean) => void;
  openPostSession: () => void;
  exitStageToSetup: () => void;
  setRecordedVideo: (video: RecordedVideoResult | null) => void;
  clearRecordedVideo: () => void;

  setAudioProfile: (profile: AudioProfile) => void;
  setMicOnlyNatural: (on: boolean) => void;
  setBeatRecVol: (vol: number) => void;
  setVoiceRecVol: (vol: number) => void;
  setBallLagMs: (ms: number) => void;
  setMicLagMs: (ms: number) => void;
  setDriveUrl: (url: string) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  frameMode: 'framed',
  activeTab: 'setup',
  activeView: 'setup',
  openSheet: null,
  toastMessage: null,

  packIdx: 0,
  scheme: 'AABB',
  fillMode: 'all',
  durationBars: APP_CONFIG.defaultDurationBars,

  beats: FALLBACK_BEATS,
  activeBeatId: 'b1',
  libFilter: 'all',
  libSort: 'bpm_desc',
  searchQuery: '',
  previewPlaying: false,
  previewTime: 16,
  shuffleOn: false,
  repeatOn: false,

  recEnabled: false,
  recLayout: 'split',
  halfTimeManual: false,
  autoHalfTime: true,
  autoHalfThreshold: APP_CONFIG.defaultAutoHalfThreshold,
  countInBars: APP_CONFIG.defaultCountInBars,
  metronomeOn: false,
  sessionBars: [],
  recordedVideo: null,

  audioProfile: 'speaker',
  micOnlyNatural: false,
  beatRecVol: APP_CONFIG.defaultBeatRecVol,
  voiceRecVol: APP_CONFIG.defaultVoiceRecVol,
  ballLagMs: APP_CONFIG.defaultSyncLagMs,
  micLagMs: APP_CONFIG.defaultMicLagMs,
  driveUrl: DRIVE_LIBRARY_URL,
  storageInfo: null,

  bootstrap: async () => {
    void requestPersistentStorage();

    // 1) Carica impostazioni persistite in IndexedDB
    try {
      const saved = await loadSettings();
      if (Object.keys(saved).length > 0) {
        set((s) => ({
          audioProfile: saved.audioProfile ?? s.audioProfile,
          micOnlyNatural: saved.micOnlyNatural ?? s.micOnlyNatural,
          beatRecVol: saved.beatRecVol ?? s.beatRecVol,
          voiceRecVol: saved.voiceRecVol ?? s.voiceRecVol,
          ballLagMs: saved.ballLagMs ?? s.ballLagMs,
          micLagMs: saved.micLagMs ?? s.micLagMs,
          autoHalfTime: saved.autoHalfTime ?? s.autoHalfTime,
          autoHalfThreshold: saved.autoHalfThreshold ?? s.autoHalfThreshold,
          countInBars: saved.countInBars ?? s.countInBars,
          driveUrl:
            saved.driveUrl &&
            saved.driveUrl.trim() !== '' &&
            !saved.driveUrl.includes('freestyle-beats-it')
              ? saved.driveUrl
              : s.driveUrl,
        }));
      }
    } catch {
      // ignore if storage unavailable
    }

    // 2) Carica beat di default dal manifest + beat locali da IndexedDB
    let defaultBeats = FALLBACK_BEATS;
    try {
      const res = await fetch('/beats/manifest.json');
      if (res.ok) {
        const data = (await res.json()) as BeatsManifest;
        if (Array.isArray(data.beats) && data.beats.length > 0) {
          defaultBeats = data.beats;
        }
      }
    } catch {
      // Fallback locale già presente
    }

    let localBeats: BeatItem[] = [];
    try {
      const rows = await getAllLocalBeats();
      localBeats = rows.map(storedToBeatItem);
    } catch {
      // IndexedDB non disponibile
    }

    const merged = [...localBeats, ...defaultBeats];
    const activeBeatId = merged.some((b) => b.id === get().activeBeatId)
      ? get().activeBeatId
      : merged[0]?.id || 'b1';

    set({ beats: merged, activeBeatId });
    await get().refreshStorageInfo();
  },

  refreshStorageInfo: async () => {
    const info = await getStorageInfo();
    set({ storageInfo: info });
  },

  setFrameMode: (frameMode) => set({ frameMode }),

  switchTab: (tab) => {
    if (tab === 'settings') {
      void get().refreshStorageInfo();
      set({ openSheet: 'settings' });
      return;
    }
    set({
      activeTab: tab,
      activeView: tab,
      openSheet: null,
    });
  },

  setOpenSheet: (openSheet) => {
    if (openSheet === 'settings') {
      void get().refreshStorageInfo();
    }
    set({ openSheet });
  },

  showToast: (msg) => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toastMessage: msg });
    toastTimer = setTimeout(() => {
      set({ toastMessage: null });
    }, 2400);
  },

  setPackIdx: (packIdx) => set({ packIdx }),
  setScheme: (scheme) => set({ scheme }),
  setFillMode: (fillMode) => set({ fillMode }),
  setDurationBars: (durationBars) => set({ durationBars }),

  setActiveBeatId: (id) => {
    const found = get().beats.find((b) => b.id === id);
    const offset = found ? found.offset : 0;
    set({ activeBeatId: id, previewTime: offset });
    if (found && get().previewPlaying) {
      void beatAudioPlayer.play(found, offset);
    }
  },

  toggleFavBeat: (id) => {
    const target = get().beats.find((b) => b.id === id);
    if (!target) return;
    const nextFav = !target.fav;
    set((s) => ({
      beats: s.beats.map((b) => (b.id === id ? { ...b, fav: nextFav } : b)),
    }));
    if (target.source === 'local') {
      void updateLocalBeatFav(id, nextFav);
    }
  },

  addLocalBeat: async (stored) => {
    await saveLocalBeat(stored);
    const item = storedToBeatItem(stored);
    set((s) => ({
      beats: [item, ...s.beats],
      activeBeatId: item.id,
      previewTime: item.offset,
    }));
    await get().refreshStorageInfo();
  },

  removeLocalBeat: async (id) => {
    beatAudioPlayer.clearBeat(id);
    await deleteLocalBeat(id);
    set((s) => {
      const remaining = s.beats.filter((b) => b.id !== id);
      const nextActive =
        s.activeBeatId === id ? remaining[0]?.id || 'b1' : s.activeBeatId;
      return {
        beats: remaining,
        activeBeatId: nextActive,
        previewPlaying: s.activeBeatId === id ? false : s.previewPlaying,
      };
    });
    await get().refreshStorageInfo();
    get().showToast('Beat locale rimosso');
  },

  clearAllLocalBeats: async () => {
    const locals = get().beats.filter((b) => b.source === 'local');
    locals.forEach((b) => beatAudioPlayer.clearBeat(b.id));
    await clearLocalBeatsDb();
    set((s) => {
      const defaults = s.beats.filter((b) => b.source === 'default');
      const nextActive = defaults.some((b) => b.id === s.activeBeatId)
        ? s.activeBeatId
        : defaults[0]?.id || 'b1';
      return {
        beats: defaults,
        activeBeatId: nextActive,
        previewPlaying: false,
      };
    });
    await get().refreshStorageInfo();
    get().showToast('Cache beat importati svuotata');
  },

  resetCalibrationDefaults: () => {
    const defaults = {
      ballLagMs: APP_CONFIG.defaultSyncLagMs,
      micLagMs: APP_CONFIG.defaultMicLagMs,
      beatRecVol: APP_CONFIG.defaultBeatRecVol,
      voiceRecVol: APP_CONFIG.defaultVoiceRecVol,
      audioProfile: 'speaker' as AudioProfile,
      micOnlyNatural: false,
    };
    set(defaults);
    void saveSettings(defaults);
    get().showToast('Calibrazione e volumi ripristinati');
  },

  setLibFilter: (libFilter) => set({ libFilter }),

  cycleLibSort: () =>
    set((s) => {
      const order: LibrarySort[] = ['bpm_desc', 'name', 'artist'];
      const next = order[(order.indexOf(s.libSort) + 1) % order.length];
      return { libSort: next };
    }),

  setSearchQuery: (searchQuery) => set({ searchQuery }),

  setPreviewPlaying: (playing) => {
    const beat = selectActiveBeat(get());
    if (playing) {
      set({ previewPlaying: true });
      beatAudioPlayer.setVolume(0.85);
      void beatAudioPlayer.play(beat, get().previewTime).then((ok) => {
        if (!ok) {
          if (beat.source === 'default') {
            get().showToast('File audio non ancora presente in /beats/ (anteprima simulata)');
          } else {
            get().showToast('Impossibile riprodurre il file audio');
          }
        }
      });
    } else {
      beatAudioPlayer.pause();
      set({ previewPlaying: false });
    }
  },

  setPreviewTime: (previewTime) => set({ previewTime }),

  seekPreview: (sec) => {
    set({ previewTime: sec });
    beatAudioPlayer.seek(sec);
  },

  stepBeat: (delta) => {
    const { beats, activeBeatId, previewPlaying } = get();
    if (!beats.length) return;
    const idx = beats.findIndex((b) => b.id === activeBeatId);
    const nextIdx = (idx + delta + beats.length) % beats.length;
    const nextBeat = beats[nextIdx];
    set({ activeBeatId: nextBeat.id, previewTime: nextBeat.offset });
    if (previewPlaying) {
      void beatAudioPlayer.play(nextBeat, nextBeat.offset);
    }
  },

  toggleShuffle: () => set((s) => ({ shuffleOn: !s.shuffleOn })),
  toggleRepeat: () => set((s) => ({ repeatOn: !s.repeatOn })),

  toggleRec: () => {
    const next = !get().recEnabled;
    set({ recEnabled: next });
    get().showToast(next ? 'Fotocamera frontale armata' : 'Registrazione video disattivata');
  },

  toggleRecLayout: () =>
    set((s) => ({ recLayout: s.recLayout === 'split' ? 'full' : 'split' })),

  toggleHalfTimeManual: () => {
    const next = !get().halfTimeManual;
    set({ halfTimeManual: next });
    get().showToast(next ? 'Half-Time attivo (½x)' : 'Velocità normale');
  },

  setAutoHalfTime: (autoHalfTime) => {
    set({ autoHalfTime });
    void saveSettings({ autoHalfTime });
  },

  setAutoHalfThreshold: (autoHalfThreshold) => {
    set({ autoHalfThreshold });
    void saveSettings({ autoHalfThreshold });
  },

  setCountInBars: (countInBars) => {
    set({ countInBars });
    void saveSettings({ countInBars });
  },

  toggleMetronome: () => {
    const next = !get().metronomeOn;
    set({ metronomeOn: next });
    get().showToast(next ? 'Metronomo Web Audio ON' : 'Metronomo Web Audio OFF');
  },

  startStage: (reuseWords = false) => {
    const { durationBars, scheme, fillMode, sessionBars, recordedVideo } = get();
    if (recordedVideo?.url) {
      URL.revokeObjectURL(recordedVideo.url);
    }
    beatAudioPlayer.pause();
    const bars =
      reuseWords && sessionBars.length > 0
        ? sessionBars
        : generateSessionBars(durationBars, scheme, fillMode);
    set({
      sessionBars: bars,
      previewPlaying: false,
      recordedVideo: null,
      activeView: 'stage',
      openSheet: null,
    });
  },

  openPostSession: () => {
    beatAudioPlayer.pause();
    set({ activeView: 'post' });
  },

  exitStageToSetup: () => {
    beatAudioPlayer.pause();
    set({ activeView: 'setup', activeTab: 'setup' });
  },

  setRecordedVideo: (video) => {
    const prev = get().recordedVideo;
    if (prev?.url && prev.url !== video?.url) {
      URL.revokeObjectURL(prev.url);
    }
    set({ recordedVideo: video });
  },

  clearRecordedVideo: () => {
    const prev = get().recordedVideo;
    if (prev?.url) {
      URL.revokeObjectURL(prev.url);
    }
    set({ recordedVideo: null });
  },

  setAudioProfile: (audioProfile) => {
    set({ audioProfile });
    void saveSettings({ audioProfile });
  },
  setMicOnlyNatural: (micOnlyNatural) => {
    set({ micOnlyNatural });
    void saveSettings({ micOnlyNatural });
  },
  setBeatRecVol: (beatRecVol) => {
    set({ beatRecVol });
    void saveSettings({ beatRecVol });
  },
  setVoiceRecVol: (voiceRecVol) => {
    set({ voiceRecVol });
    void saveSettings({ voiceRecVol });
  },
  setBallLagMs: (ballLagMs) => {
    set({ ballLagMs });
    void saveSettings({ ballLagMs });
  },
  setMicLagMs: (micLagMs) => {
    set({ micLagMs });
    void saveSettings({ micLagMs });
  },
  setDriveUrl: (driveUrl) => {
    set({ driveUrl });
    void saveSettings({ driveUrl });
  },
}));

export const selectActiveBeat = (s: AppState): BeatItem =>
  s.beats.find((b) => b.id === s.activeBeatId) || s.beats[0];

export const selectEffectiveBpm = (s: AppState): number => {
  const base = selectActiveBeat(s).bpm;
  const autoHalf = s.autoHalfTime && base >= s.autoHalfThreshold;
  return s.halfTimeManual || autoHalf ? base / 2 : base;
};
