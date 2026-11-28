/**
 * Community points: the fair-play rules (README, "Fair play: no farming the
 * leaderboard"). Pure.
 *
 * This file has no imports at all, so scripts/check-points.mjs can load it
 * with Node's type stripping. Keep it that way: it is the one place the rules
 * and their numbers live.
 *
 * Coins (features/coins) are separate and unchanged: every game earns coins.
 * Community points only feed the leaderboard and reward variety:
 * - A game counts only when both players were checked in (verified) at the
 *   spot during the game and both confirmed the same score.
 * - Same opponent in one week (Monday 00:00 Europe/Berlin reset): the first
 *   game gives full game points, the second half, further games none.
 * - New buddy: the first counted game with someone gives the biggest bonus.
 *   Someone only counts as a new buddy once they have checked in on
 *   BUDDY_MIN_DAYS different days and played BUDDY_MIN_OPPONENTS other people,
 *   so fresh second accounts are worth nothing. You get the bonus for them
 *   later, on your first game together after they qualify.
 * - Welcome: playing someone on their first visit (their first day checked in
 *   anywhere) gives a bonus to you, to them and to the spot.
 * - New spot: your first counted game at a spot in the season.
 * - Daily cap per person (Berlin day). The spot's welcome bonus isn't capped.
 * - The ranking counts breadth (different buddies and spots per season), see
 *   standings.ts; never wins or game count.
 *
 * TODO(backend): the server computes this when both results are in; the
 * phone keeps the same function to explain the numbers.
 */

// ---------- the numbers ----------

export const POINTS = {
  /** A counted game, before the weekly repeat rule. */
  game: 10,
  /** Share of `game` for the 1st, 2nd and 3rd-or-later game with the same opponent in one week. */
  repeatShare: [1, 0.5, 0],
  /** First counted game with someone who counts as a new buddy. The biggest bonus, for both players. */
  newBuddy: 15,
  /** Playing someone on their first visit: for you, for them and for the spot. */
  welcome: 10,
  /** Your first counted game at a spot this season. */
  newSpot: 10,
  /** Most community points one person can earn on one Berlin day. */
  dailyCap: 60,
  /** A new account counts as a new buddy after checking in on this many different days… */
  buddyMinDays: 2,
  /** …and playing this many other people. */
  buddyMinOpponents: 2,
} as const;

// ---------- types ----------

/** A check-in, as far as the rules care. Only verified ones count. */
export type PointsCheckIn = { userId: string; courtId: string; from: number; until: number; verified: boolean };

export type PointsGame = {
  id: string;
  courtId: string;
  players: readonly [string, string];
  /** When the game was agreed on (request accepted). */
  startedAt: number;
  /** When the first result was entered: decides the day, week and season. */
  playedAt: number;
  /** Both players entered the same score. */
  confirmed: boolean;
};

export type PointsReason =
  | 'game'
  | 'new-buddy'
  | 'new-spot'
  /** You welcomed someone on their first visit. */
  | 'welcome'
  /** Your own first visit: you were welcomed. */
  | 'first-visit';

/** `amount` is after the daily cap, so it can be 0. */
export type PointsLine = { reason: PointsReason; amount: number };

export type PlayerPoints = {
  userId: string;
  opponentId: string;
  /** 1 for your first game with this opponent this week, 2 for the second, … */
  gameOfWeek: number;
  /** Every bonus the game earned, in the order the cap fills them. */
  lines: PointsLine[];
  /** Points the daily cap took off. */
  capped: number;
  total: number;
};

export type NotCountedReason = 'not-confirmed' | 'not-checked-in';

export type GamePoints =
  | {
      kind: 'counted';
      gameId: string;
      courtId: string;
      at: number;
      players: readonly [PlayerPoints, PlayerPoints];
      /** The spot's own welcome bonus. Counts for the spot and its district, not for a person. */
      spotBonus: number;
    }
  | { kind: 'not-counted'; gameId: string; courtId: string; at: number; reason: NotCountedReason };

export type CountedGame = Extract<GamePoints, { kind: 'counted' }>;

export type PointsHistory = {
  checkIns: readonly PointsCheckIn[];
  /** Games already scored. Order doesn't matter. */
  records: readonly GamePoints[];
};

/** `from` inclusive, `to` exclusive. */
export type Window = { from: number; to: number };

// ---------- Berlin calendar ----------
// Weeks reset on Monday 00:00 in Munich, wherever the phone is. Computed from
// the EU summer-time rule instead of Intl, so it behaves the same on every
// JavaScript engine: CET (UTC+1), and CEST (UTC+2) from 01:00 UTC on the last
// Sunday of March to 01:00 UTC on the last Sunday of October.

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

export function berlinOffset(ms: number): number {
  const year = new Date(ms).getUTCFullYear();
  const summerFrom = lastSundayUtc(year, 2) + HOUR_MS;
  const summerTo = lastSundayUtc(year, 9) + HOUR_MS;
  return ms >= summerFrom && ms < summerTo ? 2 * HOUR_MS : HOUR_MS;
}

/** 00:00 UTC of the last Sunday of `month` (0-based). */
function lastSundayUtc(year: number, month: number): number {
  const lastDay = Date.UTC(year, month + 1, 0);
  return lastDay - new Date(lastDay).getUTCDay() * DAY_MS;
}

/** Days since 1970-01-01 on Berlin's calendar. */
export function berlinDay(ms: number): number {
  return Math.floor((ms + berlinOffset(ms)) / DAY_MS);
}

/** Weeks (Monday to Sunday) since the week of 1970-01-01, a Thursday. */
export function berlinWeek(ms: number): number {
  return Math.floor((berlinDay(ms) + 3) / 7);
}

/** Monday 00:00 Berlin time of week `week`, as a timestamp. */
export function berlinWeekStart(week: number): number {
  const localMidnight = (week * 7 - 3) * DAY_MS;
  // Summer time switches on a Sunday at 01:00 UTC, so an hour before Monday
  // 00:00 already has Monday's offset.
  return localMidnight - berlinOffset(localMidnight - HOUR_MS);
}

/** When the weekly repeat rule resets next ("back on Monday"). */
export function nextWeeklyReset(now: number): number {
  return berlinWeekStart(berlinWeek(now) + 1);
}

// ---------- scoring one game ----------

/**
 * Community points for one game, for both players and the spot. `history`
 * holds the games scored before it (any order) and everyone's check-ins.
 * `season` is the season the game was played in.
 */
export function communityPoints(game: PointsGame, history: PointsHistory, season: Window): GamePoints {
  const head = { gameId: game.id, courtId: game.courtId, at: game.playedAt };
  if (!game.confirmed) return { kind: 'not-counted', ...head, reason: 'not-confirmed' };
  if (!game.players.every((p) => wasCheckedIn(p, game, history.checkIns))) {
    return { kind: 'not-counted', ...head, reason: 'not-checked-in' };
  }
  const prior = counted(history.records).filter((r) => r.gameId !== game.id);
  const [a, b] = game.players;
  const players = [
    playerPoints(a, b, game, history.checkIns, prior, season),
    playerPoints(b, a, game, history.checkIns, prior, season),
  ] as const;
  const newcomers = players.filter((p) => p.lines.some((l) => l.reason === 'first-visit')).length;
  return { kind: 'counted', ...head, players, spotBonus: newcomers * POINTS.welcome };
}

/**
 * Scores games in the order they were played, each against the ones before.
 * For seeding (demo) and tests; the app scores one game at a time.
 */
export function scoreGames(
  games: readonly PointsGame[],
  checkIns: readonly PointsCheckIn[],
  seasonOf: (at: number) => Window,
  records: readonly GamePoints[] = [],
): GamePoints[] {
  const out = [...records];
  for (const game of [...games].sort((x, y) => x.playedAt - y.playedAt)) {
    out.push(communityPoints(game, { checkIns, records: out }, seasonOf(game.playedAt)));
  }
  return out;
}

function playerPoints(
  me: string,
  them: string,
  game: PointsGame,
  checkIns: readonly PointsCheckIn[],
  prior: readonly CountedGame[],
  season: Window,
): PlayerPoints {
  const mine = prior.flatMap((r) => r.players.filter((p) => p.userId === me).map((p) => ({ record: r, points: p })));
  const week = berlinWeek(game.playedAt);
  const gameOfWeek = 1 + mine.filter((m) => m.points.opponentId === them && berlinWeek(m.record.at) === week).length;
  const gotFrom = (reason: PointsReason, opponent?: string) =>
    mine.some((m) => (opponent === undefined || m.points.opponentId === opponent) && m.points.lines.some((l) => l.reason === reason));

  const earned: PointsLine[] = [];
  const base = Math.round(POINTS.game * weeklyShare(gameOfWeek));
  if (base > 0) earned.push({ reason: 'game', amount: base });
  if (!gotFrom('new-buddy', them) && countsAsNewBuddy(them, me, game.playedAt, checkIns, prior)) {
    earned.push({ reason: 'new-buddy', amount: POINTS.newBuddy });
  }
  const playedHereThisSeason = mine.some((m) => m.record.courtId === game.courtId && inWindow(m.record.at, season));
  if (!playedHereThisSeason) earned.push({ reason: 'new-spot', amount: POINTS.newSpot });
  if (isFirstVisit(them, game.playedAt, checkIns) && !gotFrom('welcome', them)) {
    earned.push({ reason: 'welcome', amount: POINTS.welcome });
  }
  if (isFirstVisit(me, game.playedAt, checkIns) && !gotFrom('first-visit')) {
    earned.push({ reason: 'first-visit', amount: POINTS.welcome });
  }

  const today = berlinDay(game.playedAt);
  const usedToday = mine.filter((m) => berlinDay(m.record.at) === today).reduce((sum, m) => sum + m.points.total, 0);
  return { userId: me, opponentId: them, gameOfWeek, ...applyCap(earned, POINTS.dailyCap - usedToday) };
}

/** Share of the game points for the nth game with the same opponent this week. */
export function weeklyShare(gameOfWeek: number): number {
  const shares = POINTS.repeatShare;
  return shares[Math.min(Math.max(gameOfWeek, 1), shares.length) - 1];
}

/** Fills the lines in order until `room` runs out. */
export function applyCap(earned: readonly PointsLine[], room: number): { lines: PointsLine[]; capped: number; total: number } {
  let left = Math.max(0, room);
  const lines = earned.map((l) => {
    const amount = Math.min(l.amount, left);
    left -= amount;
    return { reason: l.reason, amount };
  });
  const total = lines.reduce((sum, l) => sum + l.amount, 0);
  const wanted = earned.reduce((sum, l) => sum + l.amount, 0);
  return { lines, capped: wanted - total, total };
}

// ---------- the anti-cheat checks ----------

/** Checked in (verified) at the game's spot at some point during the game. */
export function wasCheckedIn(userId: string, game: PointsGame, checkIns: readonly PointsCheckIn[]): boolean {
  return checkIns.some(
    (c) => c.userId === userId && c.courtId === game.courtId && c.verified && c.from <= game.playedAt && c.until >= game.startedAt,
  );
}

/**
 * Whether `userId` counts as a new buddy for `forUser` at `at`: checked in on
 * enough different days, and played enough people other than `forUser`.
 */
export function countsAsNewBuddy(
  userId: string,
  forUser: string,
  at: number,
  checkIns: readonly PointsCheckIn[],
  records: readonly GamePoints[],
): boolean {
  const days = new Set(checkIns.filter((c) => c.userId === userId && c.verified && c.from <= at).map((c) => berlinDay(c.from)));
  if (days.size < POINTS.buddyMinDays) return false;
  const others = new Set<string>();
  for (const r of counted(records)) {
    if (r.at >= at) continue;
    for (const p of r.players) if (p.userId === userId && p.opponentId !== forUser) others.add(p.opponentId);
  }
  return others.size >= POINTS.buddyMinOpponents;
}

/** `at` falls on the first Berlin day `userId` ever checked in (verified). */
export function isFirstVisit(userId: string, at: number, checkIns: readonly PointsCheckIn[]): boolean {
  let first = Infinity;
  for (const c of checkIns) if (c.userId === userId && c.verified && c.from < first) first = c.from;
  return first !== Infinity && berlinDay(first) === berlinDay(at);
}

// ---------- small helpers ----------

export function counted(records: readonly GamePoints[]): CountedGame[] {
  return records.filter((r): r is CountedGame => r.kind === 'counted');
}

export function inWindow(at: number, { from, to }: Window): boolean {
  return at >= from && at < to;
}
