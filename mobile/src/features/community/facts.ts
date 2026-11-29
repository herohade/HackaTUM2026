/**
 * Court facts the community votes on: who may play, and when it's open.
 * Pure functions only; the votes themselves live in store.ts.
 */
import type { Topic, Vote } from '@/features/community/types';
import { t, type Key } from '@/features/i18n';

export type Access = 'public' | 'restricted' | 'private';

/** Labels are getters, read when shown, so they follow the app language. */
function option<V extends string>(value: V, label: Key, hint?: Key) {
  return {
    value,
    get label() {
      return t(label);
    },
    get hint() {
      return hint ? t(hint) : '';
    },
  };
}

export const ACCESS_OPTIONS: { value: Access; label: string; hint: string }[] = [
  option('public', 'access.public', 'access.publicHint'),
  option('restricted', 'access.sometimes', 'access.sometimesHint'),
  option('private', 'access.private', 'access.privateHint'),
];

/**
 * Opening hours as a small set of keys instead of free text, so votes add up.
 * `dusk` is Munich's park rule (Grünanlagensatzung): 8:00 until dark, at the latest 22:00.
 * Custom ranges are stored as `HH-HH`, e.g. `07-21`.
 */
export const HOURS_PRESETS: { value: string; label: string }[] = [
  option('24/7', 'hours.always'),
  option('dusk', 'hours.dusk'),
  option('after-school', 'hours.afterSchool'),
];

export function hoursLabel(value: string): string {
  const preset = HOURS_PRESETS.find((p) => p.value === value);
  if (preset) return preset.label;
  const m = /^(\d{2})-(\d{2})$/.exec(value);
  return m ? t('hours.range', { from: `${Number(m[1])}:00`, to: `${Number(m[2])}:00` }) : value;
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

/** When the opening hours are unknown: a sensible day for an outdoor court, until midnight. */
const UNKNOWN_HOURS = { from: 7, to: 24 };

/**
 * Start hours for a planned match on `day` (any time that day), at `hours`
 * (a value from the tally; undefined when nobody knows). Today only lists full
 * hours still ahead of `now`. An hour counts when the court is open at its start.
 */
export function matchStartHours(hours: string | undefined, day: Date, now: Date): number[] {
  const out: number[] = [];
  for (let h = 0; h < 24; h++) {
    const at = new Date(day);
    at.setHours(h, 0, 0, 0);
    if (at.getTime() <= now.getTime()) continue;
    const open = hours ? isOpenAt(hours, at) : null;
    if (open === true || (open === null && h >= UNKNOWN_HOURS.from && h < UNKNOWN_HOURS.to)) out.push(h);
  }
  return out;
}

/** Can a match start right now: open by the known hours, or within the default day when unknown. */
export function canStartNow(hours: string | undefined, now: Date): boolean {
  const open = hours ? isOpenAt(hours, now) : null;
  if (open !== null) return open;
  const h = now.getHours();
  return h >= UNKNOWN_HOURS.from && h < UNKNOWN_HOURS.to;
}

export type Tally = {
  /** Every option with at least one vote, plus the presets, most votes first. */
  options: { value: string; votes: number }[];
  total: number;
  mine?: string;
  /** What we show as the answer: the vote leader, else OSM's value. */
  answer?: string;
  /** Where the answer comes from. `host`: a host of the spot set it (`withHostAnswer`). */
  source: 'host' | 'votes' | 'osm' | 'none';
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

/**
 * A host's vote decides (hosts run the spot, Host tools): with several hosts,
 * the best-ranked host who voted. `hostIds` best first. Otherwise the tally as is.
 */
export function withHostAnswer(t: Tally, votes: Vote[], courtId: string, topic: Topic, hostIds: readonly string[]): Tally {
  for (const id of hostIds) {
    const v = votes.find((x) => x.courtId === courtId && x.topic === topic && x.userId === id);
    if (v) return { ...t, answer: v.value, source: 'host' };
  }
  return t;
}
