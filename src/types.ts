export type AppTab = 'library' | 'setup' | 'settings';
export type AppView = 'setup' | 'library' | 'stage' | 'post';

export type RhymeScheme = 'AABB' | 'ABAB' | 'AAAA' | 'NONE';
export type FillMode = 'all' | 'first' | 'last' | 'none';
export type RecLayout = 'split' | 'full';
export type AudioProfile = 'speaker' | 'headphones';
export type BeatSource = 'default' | 'local';
export type LibraryFilter = 'all' | 'default' | 'local' | 'fav' | 'Boom Bap' | 'Trap' | 'Drill' | 'Chill';
export type LibrarySort = 'bpm_desc' | 'name' | 'artist';
export type SheetId = 'settings' | 'drive' | 'import' | null;

export interface RhymeColor {
  bg: string;
  border: string;
}

export interface RhymeBucket {
  id: string;
  stressedVowel: 'a' | 'e' | 'i' | 'o' | 'u';
  ending: string;
  words: string[];
}

export interface SessionBar {
  barNum: number;
  word: string;
  color: RhymeColor | null;
  show: boolean;
  isCountIn?: boolean;
}

export interface BeatItem {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  offset: number;
  duration: number;
  genre: string;
  filterTag: 'Boom Bap' | 'Trap' | 'Drill' | 'Chill';
  source: BeatSource;
  fav: boolean;
  grad: string;
  audioUrl?: string;
}

export interface SetupPack {
  name: string;
  words: string[];
  colors: number[];
}

export interface BeatsManifest {
  version: number;
  beats: BeatItem[];
}
