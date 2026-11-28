/**
 * The Ranks screen's podium and list, built from the city-wide standings in
 * standings.ts. Pure.
 *
 * The top three stand on the podium and the next ones are rows, up to
 * BOARD_SIZE. Your own entry is added below when it's further down, so you
 * always see where you (or your district, or your home spot) stand.
 */
import type { Ranked } from '@/features/coins/standings';

export type RankTab = 'districts' | 'spots' | 'buddies';

/** Podium plus rows. Bounded so a city with hundreds of spots still renders a short list. */
export const BOARD_SIZE = 10;
const PODIUM_SIZE = 3;

export type BoardEntry = { id: string; rank: number; points: number; name: string; mine: boolean };

export type Board = {
  /** First, second and third place, in that order; undefined when fewer have points. */
  podium: readonly [BoardEntry | undefined, BoardEntry | undefined, BoardEntry | undefined];
  /** Places 4 to BOARD_SIZE. */
  rows: BoardEntry[];
  /** Your entry when it's below BOARD_SIZE. */
  mineBelow?: BoardEntry;
  /** Whether you're on the board at all (you need points this season). */
  onBoard: boolean;
  isEmpty: boolean;
};

/**
 * `nameOf` is only called for the entries shown, so a long standings list
 * costs one pass, not one lookup per entry.
 */
export function buildBoard<K extends string | number>(
  standings: readonly Ranked<K>[],
  nameOf: (key: K) => string,
  mineKey: K | undefined,
): Board {
  const mineIndex = mineKey === undefined ? -1 : standings.findIndex((s) => s.key === mineKey);
  const entry = (s: Ranked<K>, index: number): BoardEntry => ({
    id: String(s.key),
    rank: s.rank,
    points: s.points,
    name: nameOf(s.key),
    mine: index === mineIndex,
  });
  const shown = standings.slice(0, BOARD_SIZE).map(entry);
  return {
    podium: [shown.at(0), shown.at(1), shown.at(2)],
    rows: shown.slice(PODIUM_SIZE),
    mineBelow: mineIndex >= BOARD_SIZE ? entry(standings[mineIndex], mineIndex) : undefined,
    onBoard: mineIndex >= 0,
    isEmpty: standings.length === 0,
  };
}

const pointsFormat = new Intl.NumberFormat('en-GB');

/** "1,240" */
export function formatPoints(points: number): string {
  return pointsFormat.format(points);
}

/** "1st", "2nd", "3rd", "11th", "22nd": for screen readers. */
export function ordinal(n: number): string {
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  const suffix: Record<number, string> = { 1: 'st', 2: 'nd', 3: 'rd' };
  return `${n}${suffix[n % 10] ?? 'th'}`;
}
