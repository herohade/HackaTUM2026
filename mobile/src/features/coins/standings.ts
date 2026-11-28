/**
 * City-wide ranks for the Ranks tab: districts, spots and buddies, by coins
 * earned in a window (usually the current season). Pure.
 */
import type { CoinEntry } from '@/features/coins/ledger';
import type { DistrictId } from '@/features/districts/districts';

export type Ranked<K> = { key: K; points: number; rank: number };

/** Equal points share a rank (1, 2, 2, 4). `sorted` must be ordered by points, descending. */
export function withSharedRanks<T extends { points: number }>(sorted: T[]): (T & { rank: number })[] {
  const out: (T & { rank: number })[] = [];
  sorted.forEach((row, i) => {
    const prev = out[i - 1];
    out.push({ ...row, rank: prev && prev.points === row.points ? prev.rank : i + 1 });
  });
  return out;
}

type Window = { from: number; to: number };

/** Players by coins in the window. */
export function playerStandings(ledgers: Map<string, CoinEntry[]>, window: Window): Ranked<string>[] {
  const points = new Map<string, number>();
  for (const [userId, entries] of ledgers) add(points, userId, sumIn(entries, window));
  return rank(points);
}

/** Courts by coins earned there in the window (check-ins and games; quests belong to no court). */
export function spotStandings(ledgers: Map<string, CoinEntry[]>, window: Window): Ranked<string>[] {
  const points = new Map<string, number>();
  for (const entries of ledgers.values()) {
    for (const e of entries) if (e.courtId && inWindow(e.at, window)) add(points, e.courtId, e.amount);
  }
  return rank(points);
}

/** Districts by the coins their players earned in the window. Players without a district don't count. */
export function districtStandings(
  ledgers: Map<string, CoinEntry[]>,
  districtOf: (userId: string) => DistrictId | undefined,
  window: Window,
): Ranked<DistrictId>[] {
  const points = new Map<DistrictId, number>();
  for (const [userId, entries] of ledgers) {
    const district = districtOf(userId);
    if (district !== undefined) add(points, district, sumIn(entries, window));
  }
  return rank(points);
}

function inWindow(at: number, { from, to }: Window) {
  return at >= from && at < to;
}

function sumIn(entries: CoinEntry[], window: Window): number {
  return entries.reduce((s, e) => (inWindow(e.at, window) ? s + e.amount : s), 0);
}

function add<K>(points: Map<K, number>, key: K, amount: number) {
  if (amount > 0) points.set(key, (points.get(key) ?? 0) + amount);
}

function rank<K extends string | number>(points: Map<K, number>): Ranked<K>[] {
  const sorted = [...points.entries()]
    .map(([key, p]) => ({ key, points: p }))
    .sort((a, b) => b.points - a.points || String(a.key).localeCompare(String(b.key)));
  return withSharedRanks(sorted);
}
