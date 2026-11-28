/**
 * One-on-one games and their results. Pure; state in games/store.ts.
 *
 * Rules (project brief, "Scoring and fair play"):
 * - A ranked result counts only when both players entered the same score.
 * - Different scores = disputed. Disputed or unanswered for ANSWER_WINDOW_MS
 *   becomes "played, no result": both keep activity coins, no rank moves.
 * - No auto-confirm, ever.
 * - Friendly games need no confirmation.
 * - A disputed game can be settled with a decider (a one-set rematch); the
 *   decider is its own ranked game, and only it can earn the win bonus.
 */
import type { User } from '@/features/community/types';
import type { Sport } from '@/features/courts/osm';
import { DAY } from '@/features/time/week';

export const ANSWER_WINDOW_MS = DAY;

/** Sets won, in the order of `Game.players`. */
export type Score = readonly [number, number];
export type GameEntry = { by: string; score: Score; at: number };

export type GameResult =
  /** Accepted, nobody has entered a result yet. */
  | { kind: 'open' }
  | { kind: 'friendly'; at: number }
  /** One or two entries, at most one per player. */
  | { kind: 'ranked'; entries: GameEntry[] };

export type Game = {
  id: string;
  courtId: string;
  sport: Sport;
  players: readonly [User, User];
  createdAt: number;
  /** 3 = best of three; deciders are a single set. */
  bestOf: 1 | 3;
  requestId?: string;
  /** On a decider: the disputed game it settles. */
  deciderOf?: string;
  /** On a disputed game: its decider. */
  deciderId?: string;
  result: GameResult;
};

export type GameStatus =
  | { kind: 'open' }
  | { kind: 'friendly'; at: number }
  | { kind: 'awaiting'; entry: GameEntry; waitingFor: User; expiresAt: number }
  | { kind: 'confirmed'; score: Score; at: number; winner?: User }
  | { kind: 'disputed'; entries: readonly [GameEntry, GameEntry]; expiresAt: number }
  | { kind: 'decider'; deciderId: string }
  /** "Played, no result". */
  | { kind: 'no-result'; reason: 'unanswered' | 'disputed' };

export function gameStatus(game: Game, now: number): GameStatus {
  if (game.deciderId) return { kind: 'decider', deciderId: game.deciderId };
  const { result } = game;
  if (result.kind === 'open') return { kind: 'open' };
  if (result.kind === 'friendly') return { kind: 'friendly', at: result.at };

  const [first, second] = [...result.entries].sort((a, b) => a.at - b.at);
  if (!first) return { kind: 'open' };
  if (!second) {
    const expiresAt = first.at + ANSWER_WINDOW_MS;
    if (now >= expiresAt) return { kind: 'no-result', reason: 'unanswered' };
    const waitingFor = game.players[0].id === first.by ? game.players[1] : game.players[0];
    return { kind: 'awaiting', entry: first, waitingFor, expiresAt };
  }
  if (sameScore(first.score, second.score)) {
    return { kind: 'confirmed', score: first.score, at: second.at, winner: winnerOf(game, first.score) };
  }
  const expiresAt = second.at + ANSWER_WINDOW_MS;
  if (now >= expiresAt) return { kind: 'no-result', reason: 'disputed' };
  return { kind: 'disputed', entries: [first, second], expiresAt };
}

/**
 * The agreed score when both players entered the same one (and no decider
 * replaced the game). Independent of the clock: a confirmation never expires.
 */
export function confirmedScore(game: Game): Score | undefined {
  if (game.deciderId || game.result.kind !== 'ranked') return undefined;
  const [a, b] = game.result.entries;
  return a && b && sameScore(a.score, b.score) ? a.score : undefined;
}

/** When the game counts as played (first result entered, or marked friendly). */
export function playedAt(game: Game): number | undefined {
  const { result } = game;
  if (result.kind === 'friendly') return result.at;
  if (result.kind === 'ranked' && result.entries.length > 0) return Math.min(...result.entries.map((e) => e.at));
  return undefined;
}

export function opponentOf(game: Game, userId: string): User {
  return game.players[0].id === userId ? game.players[1] : game.players[0];
}

/** The score from one player's side: sets they won, sets the other won. */
export function scoreFor(game: Game, score: Score, userId: string): { mine: number; theirs: number } {
  return game.players[0].id === userId ? { mine: score[0], theirs: score[1] } : { mine: score[1], theirs: score[0] };
}

/** Builds a `Score` in `players` order from one player's side. */
export function scoreFrom(game: Game, userId: string, mine: number, theirs: number): Score {
  return game.players[0].id === userId ? [mine, theirs] : [theirs, mine];
}

/** A finished score: someone reached the sets needed to win, the other didn't. */
export function isCompleteScore(score: Score, bestOf: Game['bestOf']): boolean {
  const toWin = Math.ceil(bestOf / 2);
  const [a, b] = score;
  return Number.isInteger(a) && Number.isInteger(b) && Math.max(a, b) === toWin && Math.min(a, b) >= 0 && Math.min(a, b) < toWin;
}

export function winnerOf(game: Game, score: Score): User | undefined {
  if (score[0] === score[1]) return undefined;
  return score[0] > score[1] ? game.players[0] : game.players[1];
}

/** Adds or replaces `entry.by`'s entry ("I made a mistake, fix my score"). */
export function withEntry(game: Game, entry: GameEntry): Game {
  const previous = game.result.kind === 'ranked' ? game.result.entries.filter((e) => e.by !== entry.by) : [];
  return { ...game, result: { kind: 'ranked', entries: [...previous, entry] } };
}

/** Whether two players had played each other before `before` (any game that counts as played). */
export function playedBefore(games: Game[], a: string, b: string, before: number): boolean {
  return games.some((g) => {
    const at = playedAt(g);
    const ids = g.players.map((p) => p.id);
    return at !== undefined && at < before && ids.includes(a) && ids.includes(b);
  });
}

/** Everyone `userId` has played with (games that count as played). */
export function pastOpponents(games: Game[], userId: string): Set<string> {
  const out = new Set<string>();
  for (const g of games) {
    if (playedAt(g) === undefined || !g.players.some((p) => p.id === userId)) continue;
    out.add(opponentOf(g, userId).id);
  }
  return out;
}

function sameScore(a: Score, b: Score): boolean {
  return a[0] === b[0] && a[1] === b[1];
}
