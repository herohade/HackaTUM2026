/**
 * Court facts the community votes on: who may play, and when it's open.
 * Pure functions only; the votes themselves live in store.ts.
 */
import type { Topic, Vote } from '@/features/community/types';

export type Access = 'public' | 'restricted' | 'private';

export const ACCESS_OPTIONS: { value: Access; label: string; hint: string }[] = [
  { value: 'public', label: 'Public', hint: 'Anyone can walk in and play' },
  { value: 'restricted', label: 'Sometimes', hint: 'School or club; open to all only at certain times' },
  { value: 'private', label: 'Private', hint: 'Members or residents only' },
];

/**
 * Opening hours as a small set of keys instead of free text, so votes add up.
 * `dusk` is Munich's park rule (Grünanlagensatzung): 8:00 until dark, at the latest 22:00.
 * Custom ranges are stored as `HH-HH`, e.g. `07-21`.
 */
export const HOURS_PRESETS: { value: string; label: string }[] = [
  { value: '24/7', label: 'Always open' },
  { value: 'dusk', label: '8:00 until dark' },
  { value: 'after-school', label: 'After school and weekends' },
];

export function hoursLabel(value: string): string {
  const preset = HOURS_PRESETS.find((p) => p.value === value);
  if (preset) return preset.label;
  const m = /^(\d{2})-(\d{2})$/.exec(value);
  return m ? `${Number(m[1])}:00 to ${Number(m[2])}:00` : value;
}

/** Map OSM's `opening_hours` to one of our keys where it clearly matches. */
export function hoursFromOsm(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  if (raw.trim() === '24/7') return '24/7';
  if (raw.includes('dusk')) return 'dusk';
  const m = /^(\d{2}):00-(\d{2}):00$/.exec(raw.trim());
  return m ? `${m[1]}-${m[2]}` : undefined;
}

/** Is the court open at `now`, or null when we can't tell. */
export function isOpenAt(value: string, now: Date): boolean | null {
  const h = now.getHours() + now.getMinutes() / 60;
  if (value === '24/7') return true;
  // "Until dark" depends on the season; 8–22 is the legal maximum.
  if (value === 'dusk') return h >= 8 && h < 22;
  if (value === 'after-school') {
    const weekend = now.getDay() === 0 || now.getDay() === 6;
    return weekend ? h >= 8 && h < 20 : h >= 16 && h < 20;
  }
  const m = /^(\d{2})-(\d{2})$/.exec(value);
  return m ? h >= Number(m[1]) && h < Number(m[2]) : null;
}

export type Tally = {
  /** Every option with at least one vote, plus the presets, most votes first. */
  options: { value: string; votes: number }[];
  total: number;
  mine?: string;
  /** What we show as the answer: the vote leader, else OSM's value. */
  answer?: string;
  /** Where the answer comes from. */
  source: 'votes' | 'osm' | 'none';
};

export function tally(
  votes: Vote[],
  courtId: string,
  topic: Topic,
  userId: string,
  presets: string[],
  osmValue: string | undefined,
): Tally {
  const counts = new Map<string, number>(presets.map((p) => [p, 0]));
  if (osmValue && !counts.has(osmValue)) counts.set(osmValue, 0);
  let mine: string | undefined;
  for (const v of votes) {
    if (v.courtId !== courtId || v.topic !== topic) continue;
    counts.set(v.value, (counts.get(v.value) ?? 0) + 1);
    if (v.userId === userId) mine = v.value;
  }
  const options = [...counts.entries()]
    .map(([value, n]) => ({ value, votes: n }))
    .sort((a, b) => b.votes - a.votes || rank(presets, a.value) - rank(presets, b.value));
  const total = options.reduce((s, o) => s + o.votes, 0);
  // A tie at the top means people disagree, so there's no answer from votes.
  const leader = total > 0 && options[0].votes > (options[1]?.votes ?? 0) ? options[0].value : undefined;
  if (leader) return { options, total, mine, answer: leader, source: 'votes' };
  if (osmValue) return { options, total, mine, answer: osmValue, source: 'osm' };
  return { options, total, mine, source: 'none' };
}

/** Presets keep their order on a tie; custom answers go after them. */
const rank = (presets: string[], value: string) => {
  const i = presets.indexOf(value);
  return i === -1 ? presets.length : i;
};
