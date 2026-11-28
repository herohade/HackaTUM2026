/**
 * Coins: why each coin was earned. Pure and derived from the history, so a
 * coin can't be awarded twice and there is nothing to keep in sync.
 *
 * Showing up is what scores (project brief). Winning earns nothing extra
 * (README "Fair play", SCREENS.md "no win bonus"): coins are for every game,
 * friends included; community points (features/points) reward variety.
 * - check-in: a verified check-in, once per court per day
 * - new spot: your first verified check-in at a court
 * - game played: any game that counts as played (friendly, confirmed,
 *   disputed or unanswered: "both keep their activity coins")
 * - new buddy: your first game with someone
 * - quest: a weekly quest's reward, once per week
 *
 * Accepted risk: games aren't capped per day. TODO(backend): rate-limit games
 * between the same two players if farming shows up.
 */
import { historyOf, type History } from '@/features/coins/history';
import { weeklyQuests, type QuestId } from '@/features/coins/quests';
import { opponentOf, playedAt, type Game } from '@/features/games/results';
import { dayKey, startOfWeek } from '@/features/time/week';

export const COINS = { checkIn: 10, newSpot: 10, gamePlayed: 10, newBuddy: 10 } as const;

/**
 * 'win-bonus' is no longer awarded. It stays in the union only because
 * components/match-result-dispute/coins-earned.tsx and games/match-result.ts
 * (other owners) still list it; remove it there, then here.
 */
export type CoinReason = 'check-in' | 'new-spot' | 'game-played' | 'new-buddy' | 'win-bonus' | 'quest';

export type CoinEntry = {
  /** Stable per entry, for list keys. */
  key: string;
  userId: string;
  at: number;
  amount: number;
  reason: CoinReason;
  courtId?: string;
  gameId?: string;
  questId?: QuestId;
};

/**
 * userId → their coin entries, oldest first. Everyone in the history gets one.
 * `now` keeps quests from completing ahead of time (see `weeklyQuests`).
 */
export function coinLedgers(history: History, now: number): Map<string, CoinEntry[]> {
  const userIds = new Set<string>();
  for (const c of history.checkIns) userIds.add(c.user.id);
  for (const g of history.games) for (const p of g.players) userIds.add(p.id);

  const out = new Map<string, CoinEntry[]>();
  for (const userId of userIds) out.set(userId, ledgerOf(userId, historyOf(history, userId), now));
  return out;
}

export function totalCoins(entries: CoinEntry[] | undefined): number {
  return (entries ?? []).reduce((sum, e) => sum + e.amount, 0);
}

/** Coins one game earned, e.g. "35 coins added" on a confirmed result. */
export function coinsForGame(entries: CoinEntry[] | undefined, gameId: string): number {
  return totalCoins(entries?.filter((e) => e.gameId === gameId));
}

/** `history` must already be narrowed to the player (see `historyOf`). */
function ledgerOf(userId: string, history: History, now: number): CoinEntry[] {
  const entries = [...checkInCoins(userId, history), ...gameCoins(userId, history)];
  entries.push(...questCoins(userId, history, entries, now));
  return entries.sort((a, b) => a.at - b.at);
}

function checkInCoins(userId: string, history: History): CoinEntry[] {
  const out: CoinEntry[] = [];
  const visitedCourts = new Set<string>();
  const countedDays = new Set<string>();
  const verified = history.checkIns.filter((c) => c.verified).sort((a, b) => a.createdAt - b.createdAt);
  for (const c of verified) {
    const day = `${c.courtId}@${dayKey(c.createdAt)}`;
    if (!countedDays.has(day)) {
      countedDays.add(day);
      out.push({ key: `check-in:${c.id}`, userId, at: c.createdAt, amount: COINS.checkIn, reason: 'check-in', courtId: c.courtId });
    }
    if (!visitedCourts.has(c.courtId)) {
      visitedCourts.add(c.courtId);
      out.push({ key: `new-spot:${c.id}`, userId, at: c.createdAt, amount: COINS.newSpot, reason: 'new-spot', courtId: c.courtId });
    }
  }
  return out;
}

function gameCoins(userId: string, history: History): CoinEntry[] {
  const out: CoinEntry[] = [];
  const buddies = new Set<string>();
  const played: { game: Game; at: number }[] = [];
  for (const game of history.games) {
    const at = playedAt(game);
    if (at !== undefined) played.push({ game, at });
  }
  played.sort((a, b) => a.at - b.at);

  for (const { game, at } of played) {
    const base = { userId, at, courtId: game.courtId, gameId: game.id };
    out.push({ ...base, key: `played:${game.id}`, amount: COINS.gamePlayed, reason: 'game-played' });
    const other = opponentOf(game, userId).id;
    if (!buddies.has(other)) {
      buddies.add(other);
      out.push({ ...base, key: `buddy:${game.id}`, amount: COINS.newBuddy, reason: 'new-buddy' });
    }
  }
  return out;
}

function questCoins(userId: string, history: History, activity: CoinEntry[], now: number): CoinEntry[] {
  const weeks = new Set(activity.map((e) => startOfWeek(e.at)));
  const out: CoinEntry[] = [];
  for (const weekStart of weeks) {
    for (const q of weeklyQuests(userId, history, weekStart, now)) {
      if (q.completedAt === undefined) continue;
      out.push({ key: `quest:${q.id}@${weekStart}`, userId, at: q.completedAt, amount: q.reward, reason: 'quest', questId: q.id });
    }
  }
  return out;
}
