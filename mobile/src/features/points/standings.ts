/**
 * Community-point totals and the three Ranks scopes, from the scored games in
 * rules.ts. Pure.
 *
 * Breadth, not volume: the points already come from variety (rules.ts), and
 * every row also carries the different buddies and spots behind it ("14
 * buddies · 5 spots"), which break ties. Wins and game count never appear.
 *
 * - My spot: its regulars (anyone with a counted game there this season), by
 *   their season points.
 * - District: its spots, by points per active regular, so a small spot can win.
 * - City: districts, by the points earned at their spots. A spot's points are
 *   its games' points plus its welcome bonuses.
 */
import { withSharedRanks } from '@/features/coins/standings';
import { berlinDay, berlinWeek, counted, inWindow, type CountedGame, type GamePoints, type PlayerPoints, type Window } from '@/features/points/rules';

export type PlayerRow = { userId: string; points: number; buddies: number; spots: number; rank: number };
export type SpotRow = {
  courtId: string;
  /** Points per active regular: the ranking key. */
  points: number;
  total: number;
  regulars: number;
  rank: number;
};
export type DistrictRow<D> = { district: D; points: number; spots: number; regulars: number; rank: number };

/** One player's share of one counted game. */
export type MyGamePoints = PlayerPoints & { gameId: string; courtId: string; at: number };

// ---------- you ----------

export type MyPoints = {
  today: number;
  week: number;
  season: number;
  /** Different people you had counted games with this season. */
  buddies: number;
  /** Different spots you had counted games at this season. */
  spots: number;
};

export function myPoints(records: readonly GamePoints[], userId: string, now: number, season: Window): MyPoints {
  const mine = gamesOf(records, userId);
  const inSeason = mine.filter((g) => inWindow(g.at, season));
  const sum = (games: MyGamePoints[]) => games.reduce((s, g) => s + g.total, 0);
  return {
    today: sum(mine.filter((g) => berlinDay(g.at) === berlinDay(now))),
    week: sum(mine.filter((g) => berlinWeek(g.at) === berlinWeek(now))),
    season: sum(inSeason),
    buddies: new Set(inSeason.map((g) => g.opponentId)).size,
    spots: new Set(inSeason.map((g) => g.courtId)).size,
  };
}

/** Your counted games, newest first, at most `limit`. */
export function myPointsLog(records: readonly GamePoints[], userId: string, limit: number): MyGamePoints[] {
  return gamesOf(records, userId)
    .sort((a, b) => b.at - a.at)
    .slice(0, limit);
}

/** Your counted games with `opponentId` in the Berlin week of `now`, oldest first ("Game 1 +10, Game 2 +5"). */
export function weekWith(records: readonly GamePoints[], userId: string, opponentId: string, now: number): MyGamePoints[] {
  const week = berlinWeek(now);
  return gamesOf(records, userId)
    .filter((g) => g.opponentId === opponentId && berlinWeek(g.at) === week)
    .sort((a, b) => a.at - b.at);
}

function gamesOf(records: readonly GamePoints[], userId: string): MyGamePoints[] {
  const out: MyGamePoints[] = [];
  for (const r of counted(records)) {
    const p = r.players.find((x) => x.userId === userId);
    if (p) out.push({ ...p, gameId: r.gameId, courtId: r.courtId, at: r.at });
  }
  return out;
}

// ---------- the three scopes ----------

/** "Regulars at {spot}": everyone with a counted game at `courtId` this season, by season points. */
export function spotRegulars(records: readonly GamePoints[], courtId: string, season: Window): PlayerRow[] {
  const games = counted(records).filter((r) => inWindow(r.at, season));
  const regulars = new Set(games.filter((r) => r.courtId === courtId).flatMap((r) => r.players.map((p) => p.userId)));
  const tally = new Map<string, { points: number; buddies: Set<string>; spots: Set<string> }>();
  for (const r of games) {
    for (const p of r.players) {
      if (!regulars.has(p.userId)) continue;
      const t = tally.get(p.userId) ?? { points: 0, buddies: new Set<string>(), spots: new Set<string>() };
      t.points += p.total;
      t.buddies.add(p.opponentId);
      t.spots.add(r.courtId);
      tally.set(p.userId, t);
    }
  }
  const rows = [...tally].map(([userId, t]) => ({ userId, points: t.points, buddies: t.buddies.size, spots: t.spots.size }));
  rows.sort((a, b) => b.points - a.points || b.buddies - a.buddies || b.spots - a.spots || a.userId.localeCompare(b.userId));
  return withSharedRanks(rows);
}

/** "Spots in {district}": by points per active regular this season. */
export function districtSpots<D>(
  records: readonly GamePoints[],
  district: D,
  districtOf: (courtId: string) => D | undefined,
  season: Window,
): SpotRow[] {
  const rows = [...spotTotals(records, season)]
    .filter(([courtId]) => districtOf(courtId) === district)
    .map(([courtId, s]) => ({ courtId, points: s.points / s.regulars.size, total: s.points, regulars: s.regulars.size }));
  rows.sort((a, b) => b.points - a.points || b.regulars - a.regulars || a.courtId.localeCompare(b.courtId));
  return withSharedRanks(rows);
}

/** "Districts of Munich": by the points earned at their spots this season. Spots outside any district don't count. */
export function cityDistricts<D>(
  records: readonly GamePoints[],
  districtOf: (courtId: string) => D | undefined,
  season: Window,
): DistrictRow<D>[] {
  const tally = new Map<D, { points: number; spots: number; regulars: Set<string> }>();
  for (const [courtId, s] of spotTotals(records, season)) {
    const district = districtOf(courtId);
    if (district === undefined) continue;
    const t = tally.get(district) ?? { points: 0, spots: 0, regulars: new Set<string>() };
    t.points += s.points;
    t.spots += 1;
    for (const u of s.regulars) t.regulars.add(u);
    tally.set(district, t);
  }
  const rows = [...tally].map(([district, t]) => ({ district, points: t.points, spots: t.spots, regulars: t.regulars.size }));
  rows.sort((a, b) => b.points - a.points || b.spots - a.spots || String(a.district).localeCompare(String(b.district)));
  return withSharedRanks(rows);
}

/** courtId → points earned there this season and who played there. */
function spotTotals(records: readonly GamePoints[], season: Window): Map<string, { points: number; regulars: Set<string> }> {
  const out = new Map<string, { points: number; regulars: Set<string> }>();
  for (const r of counted(records)) {
    if (!inWindow(r.at, season)) continue;
    const s = out.get(r.courtId) ?? { points: 0, regulars: new Set<string>() };
    s.points += gamePointsTotal(r);
    for (const p of r.players) s.regulars.add(p.userId);
    out.set(r.courtId, s);
  }
  return out;
}

function gamePointsTotal(r: CountedGame): number {
  return r.players[0].total + r.players[1].total + r.spotBonus;
}
