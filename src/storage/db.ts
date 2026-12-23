import Dexie, { type Table } from 'dexie';
import type { AudioProfile, BeatItem } from '../types';

export interface StoredBeat {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  offset: number;
  duration: number;
  genre: string;
  filterTag: BeatItem['filterTag'];
  fav: boolean;
  grad: string;
  blob: Blob;
  mimeType: string;
  sizeBytes: number;
  createdAt: number;
}

export interface StoredSetting {
  key: string;
  value: unknown;
}

export interface PersistedSettings {
  audioProfile: AudioProfile;
  micOnlyNatural: boolean;
  beatRecVol: number;
  voiceRecVol: number;
  ballLagMs: number;
  micLagMs: number;
  autoHalfTime: boolean;
  autoHalfThreshold: number;
  countInBars: number;
  driveUrl: string;
}

class RhymeGameDB extends Dexie {
  beats!: Table<StoredBeat, string>;
  settings!: Table<StoredSetting, string>;

  constructor() {
    super('rhyme-game-db');
    this.version(1).stores({
      beats: 'id, title, artist, bpm, filterTag, fav, createdAt',
      settings: 'key',
    });
  }
}

export const db = new RhymeGameDB();

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
  try {
    const already = await navigator.storage.persisted?.();
    if (already) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export interface StorageEstimateInfo {
  usedBytes: number;
  quotaBytes: number;
  localBeatsCount: number;
  localBeatsBytes: number;
  persisted: boolean;
}

export async function getStorageInfo(): Promise<StorageEstimateInfo> {
  let usedBytes = 0;
  let quotaBytes = 0;
  let persisted = false;
  let localBeatsCount = 0;
  let localBeatsBytes = 0;

  try {
    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      usedBytes = est.usage ?? 0;
      quotaBytes = est.quota ?? 0;
    }
    if (navigator.storage?.persisted) {
      persisted = await navigator.storage.persisted();
    }
    const all = await db.beats.toArray();
    localBeatsCount = all.length;
    localBeatsBytes = all.reduce((sum, b) => sum + (b.sizeBytes || b.blob.size || 0), 0);
  } catch {
    // Fallback silenzioso se IndexedDB non è disponibile
  }

  return { usedBytes, quotaBytes, localBeatsCount, localBeatsBytes, persisted };
}

export async function saveLocalBeat(beat: StoredBeat): Promise<void> {
  await db.beats.put(beat);
}

export async function getAllLocalBeats(): Promise<StoredBeat[]> {
  return db.beats.orderBy('createdAt').reverse().toArray();
}

export async function getLocalBeatBlob(id: string): Promise<Blob | null> {
  const row = await db.beats.get(id);
  return row ? row.blob : null;
}

export async function updateLocalBeatFav(id: string, fav: boolean): Promise<void> {
  await db.beats.update(id, { fav });
}

export async function deleteLocalBeat(id: string): Promise<void> {
  await db.beats.delete(id);
}

export async function clearAllLocalBeats(): Promise<void> {
  await db.beats.clear();
}

export async function saveSettings(partial: Partial<PersistedSettings>): Promise<void> {
  const entries = Object.entries(partial).map(([key, value]) => ({ key, value }));
  if (entries.length > 0) {
    await db.settings.bulkPut(entries);
  }
}

export async function loadSettings(): Promise<Partial<PersistedSettings>> {
  const rows = await db.settings.toArray();
  const out: Record<string, unknown> = {};
  for (const row of rows) {
    out[row.key] = row.value;
  }
  return out as Partial<PersistedSettings>;
}
