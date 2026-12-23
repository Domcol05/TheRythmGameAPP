import rhymeData from '../data/rhymeBuckets.it.json';
import type { FillMode, RhymeBucket, RhymeColor, RhymeScheme, SessionBar, SetupPack } from '../types';

export const RHYME_BUCKETS: RhymeBucket[] = (rhymeData.buckets as RhymeBucket[]).map((bucket) => ({
  ...bucket,
  words: Array.from(new Set(bucket.words)),
}));

export const RHYME_COLORS: RhymeColor[] = [
  { bg: '#FF9F24', border: '#CE7008' }, // arancio
  { bg: '#53C4FF', border: '#218AC9' }, // azzurro
  { bg: '#4ADE80', border: '#1FA350' }, // verde
  { bg: '#FF6B93', border: '#C93A62' }, // corallo
];

export const SETUP_PACKS: SetupPack[] = [
  { name: 'Classico Italiano', words: ['piomba', 'bomba', 'mistero', 'pensiero'], colors: [0, 0, 1, 1] },
  { name: 'Strada & Urban', words: ['strada', 'spada', 'notte', 'grotte'], colors: [2, 2, 0, 0] },
  { name: 'Flow Veloce', words: ['luce', 'produce', 'gioco', 'fuoco'], colors: [1, 1, 3, 3] },
  { name: 'Rime Dure', words: ['terra', 'guerra', 'rima', 'cima'], colors: [3, 3, 2, 2] },
];

/**
 * Genera le barre di una sessione con schema rime (focus principale AABB)
 * evitando bucket consecutivi uguali e parole ripetute troppo vicine.
 */
export function generateSessionBars(
  totalBars: number,
  scheme: RhymeScheme,
  fillMode: FillMode,
): SessionBar[] {
  const bars: SessionBar[] = [];
  let lastBucketIdx = -1;
  let lastColorIdx = -1;
  const usedWords = new Set<string>();

  const pickBucket = (): RhymeBucket => {
    let idx = Math.floor(Math.random() * RHYME_BUCKETS.length);
    if (idx === lastBucketIdx) idx = (idx + 1) % RHYME_BUCKETS.length;
    lastBucketIdx = idx;
    return RHYME_BUCKETS[idx];
  };

  const pickColor = (): RhymeColor => {
    lastColorIdx = (lastColorIdx + 1) % RHYME_COLORS.length;
    return RHYME_COLORS[lastColorIdx];
  };

  const takeWords = (bucket: RhymeBucket, count: number): string[] => {
    const available = bucket.words.filter((w) => !usedWords.has(w));
    const pool = available.length >= count ? available : [...bucket.words];
    if (available.length < count) usedWords.clear();
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, count);
    shuffled.forEach((w) => usedWords.add(w));
    return shuffled;
  };

  let i = 0;
  while (i < totalBars) {
    if (scheme === 'NONE') {
      bars.push({ barNum: i + 1, word: '', color: null, show: false });
      i += 1;
    } else if (scheme === 'AABB') {
      const bucket = pickBucket();
      const color = pickColor();
      const [w1, w2] = takeWords(bucket, 2);
      bars.push({
        barNum: i + 1,
        word: w1,
        color,
        show: fillMode === 'all' || fillMode === 'first',
      });
      if (i + 1 < totalBars) {
        bars.push({
          barNum: i + 2,
          word: w2,
          color,
          show: fillMode === 'all' || fillMode === 'last',
        });
      }
      i += 2;
    } else if (scheme === 'ABAB') {
      const bA = pickBucket();
      const cA = pickColor();
      const [a1, a2] = takeWords(bA, 2);
      const bB = pickBucket();
      const cB = pickColor();
      const [b1, b2] = takeWords(bB, 2);
      const group: Array<{ word: string; color: RhymeColor; pos: 'first' | 'last' }> = [
        { word: a1, color: cA, pos: 'first' },
        { word: b1, color: cB, pos: 'first' },
        { word: a2, color: cA, pos: 'last' },
        { word: b2, color: cB, pos: 'last' },
      ];
      group.forEach((g, idx) => {
        if (i + idx < totalBars) {
          const show =
            fillMode === 'all' ||
            (fillMode === 'first' && g.pos === 'first') ||
            (fillMode === 'last' && g.pos === 'last');
          bars.push({ barNum: i + idx + 1, word: g.word, color: g.color, show });
        }
      });
      i += 4;
    } else {
      // AAAA
      const bucket = pickBucket();
      const color = pickColor();
      const words = takeWords(bucket, 4);
      words.forEach((w, idx) => {
        if (i + idx < totalBars) {
          const show =
            fillMode === 'all' ||
            (fillMode === 'first' && idx === 0) ||
            (fillMode === 'last' && idx === 3);
          bars.push({ barNum: i + idx + 1, word: w, color, show });
        }
      });
      i += 4;
    }
  }

  return bars;
}
