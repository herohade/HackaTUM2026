/**
 * Decisions for the result and dispute screens. Pure; state in games/store.ts,
 * the result rules in games/results.ts, the coin rules in coins/ledger.ts.
 */
import type { CoinEntry, CoinReason } from '@/features/coins/ledger';
import type { GamePoints, NotCountedReason, PlayerPoints } from '@/features/points/rules';
import { playedAt, scoreFor, type Game, type GameEntry, type GameStatus } from '@/features/games/results';
import { dayKey } from '@/features/time/week';

/** A score from one player's side. */
export type Sides = { mine: number; theirs: number };

/** What the result screen shows for a game. */
export type ResultView =
  /** Score steppers, "Confirm result", "It was just a friendly game". */
  | { kind: 'enter' }
  /** Your scores didn't match: the steppers again, to fix yours or stand by it. */
  | { kind: 'fix' }
  /** You entered a score; the other player hasn't yet. */
  | { kind: 'waiting' }
  | { kind: 'done'; outcome: 'confirmed' | 'friendly' | 'no-result' }
  /** A decider replaced this game; its result lives there. */
  | { kind: 'replaced'; deciderId: string };

export type DoneOutcome = Extract<ResultView, { kind: 'done' }>['outcome'];

export function resultView(status: GameStatus, myId: string): ResultView {
  switch (status.kind) {
    case 'open':
      return { kind: 'enter' };
    case 'awaiting':
      return status.entry.by === myId ? { kind: 'waiting' } : { kind: 'enter' };
    case 'disputed':
      return { kind: 'fix' };
    case 'confirmed':
    case 'friendly':
    case 'no-result':
      return { kind: 'done', outcome: status.kind };
    case 'decider':
      return { kind: 'replaced', deciderId: status.deciderId };
  }
}

/** One row of "Both players confirm". */
export type ConfirmState = 'not-yet' | 'confirmed' | 'confirming' | 'different' | 'no-answer';

export function confirmStates(game: Game, status: GameStatus, myId: string): { mine: ConfirmState; theirs: ConfirmState } {
  switch (status.kind) {
    case 'open':
    case 'friendly':
      return { mine: 'not-yet', theirs: 'not-yet' };
    case 'awaiting':
      return status.entry.by === myId ? { mine: 'confirmed', theirs: 'confirming' } : { mine: 'not-yet', theirs: 'confirmed' };
    case 'confirmed':
      return { mine: 'confirmed', theirs: 'confirmed' };
    case 'disputed':
    case 'decider':
      return { mine: 'different', theirs: 'different' };
    case 'no-result':
      if (status.reason === 'disputed') return { mine: 'different', theirs: 'different' };
      return entryBy(game, myId) ? { mine: 'confirmed', theirs: 'no-answer' } : { mine: 'no-answer', theirs: 'confirmed' };
  }
}

export function entryBy(game: Game, userId: string): GameEntry | undefined {
  return game.result.kind === 'ranked' ? game.result.entries.find((e) => e.by === userId) : undefined;
}

/** The score to show from your side: the agreed one, else the one you entered. */
export function shownScore(game: Game, status: GameStatus, myId: string): Sides | undefined {
  if (status.kind === 'confirmed') return scoreFor(game, status.score, myId);
  const mine = entryBy(game, myId);
  return mine ? scoreFor(game, mine.score, myId) : undefined;
}

/** Each player's entry, each from their own side ("You entered 2 : 1", "Lena entered 1 : 2"). */
export function enteredScores(game: Game, myId: string, theirId: string): { mine: Sides; theirs: Sides } | undefined {
  const mine = entryBy(game, myId);
  const theirs = entryBy(game, theirId);
  if (!mine || !theirs) return undefined;
  return { mine: scoreFor(game, mine.score, myId), theirs: scoreFor(game, theirs.score, theirId) };
}

export function setsToWin(bestOf: Game['bestOf']): number {
  return Math.ceil(bestOf / 2);
}

/** One set more or less on a stepper, kept between 0 and the sets needed to win. */
export function stepSets(sets: number, by: 1 | -1, bestOf: Game['bestOf']): number {
  return Math.min(setsToWin(bestOf), Math.max(0, sets + by));
}

/**
 * Identifies the mismatch currently on record. A fixed score that still
 * doesn't match is a new entry with a new expiry, so it counts as a new
 * mismatch and the dispute screen opens again.
 */
export function disputeKey(status: GameStatus | undefined): number | undefined {
  return status?.kind === 'disputed' ? status.expiresAt : undefined;
}

export function isNewDispute(seen: number | undefined, current: number | undefined): boolean {
  return current !== undefined && current !== seen;
}

/**
 * Where the result screen's back button goes. Game on redirects to the result
 * as soon as anyone entered one (app/game/[id].tsx), so going back to it would
 * bounce straight here again: only a game nobody scored yet goes back.
 */
export function resultBackTarget(status: GameStatus): 'game' | 'home' {
  return status.kind === 'open' ? 'game' : 'home';
}

// ---------- spot points ----------

/**
 * The "Spot points" tile on a finished result. A game that earned nothing
 * says why instead of showing a bare +0.
 */
export type SpotPoints =
  | { kind: 'earned'; total: number }
  | { kind: 'none'; reason: string }
  /**
   * Confirmed, but not scored on this phone yet: with the server, the
   * check-ins a game is scored against can arrive after the game itself.
   */
  | { kind: 'counting' };

const NOT_COUNTED: Record<NotCountedReason, string> = {
  'not-checked-in': 'Needs a verified check-in',
  'not-confirmed': 'Not confirmed',
};

export function spotPoints(outcome: DoneOutcome, record: GamePoints | undefined, mine: PlayerPoints | undefined): SpotPoints {
  if (outcome === 'friendly') return { kind: 'none', reason: "Friendly games don't score" };
  if (outcome === 'no-result') return { kind: 'none', reason: 'Played, no result' };
  if (record?.kind === 'not-counted') return { kind: 'none', reason: NOT_COUNTED[record.reason] };
  if (!mine) return { kind: 'counting' };
  if (mine.total > 0) return { kind: 'earned', total: mine.total };
  return { kind: 'none', reason: mine.capped > 0 ? 'Daily limit reached' : 'No points this time' };
}

// ---------- coins ----------

export type CoinLine = { reason: Exclude<CoinReason, 'quest'>; amount: number };

/** Tile order on "You earned", as in the design. */
const LINE_ORDER: CoinLine['reason'][] = ['check-in', 'new-spot', 'new-buddy', 'game-played', 'win-bonus'];

/**
 * "You earned +N coins" for one game: the game's own coins (played, new buddy,
 * win bonus) plus the visit's check-in and new-spot coins. The visit's coins
 * are shown on the first game of that visit only (same court, same day), so
 * they are never counted twice across several games. Quest rewards are left
 * out; they arrive as their own notification.
 */
export function resultCoins(ledger: CoinEntry[], game: Game, myGames: Game[]): { lines: CoinLine[]; total: number } {
  const at = playedAt(game);
  if (at === undefined) return { lines: [], total: 0 };
  const entries = ledger.filter((e) => e.gameId === game.id);
  if (isFirstGameOfVisit(game, at, myGames)) entries.push(...visitCoins(ledger, game.courtId, at));

  const lines: CoinLine[] = [];
  for (const reason of LINE_ORDER) {
    const amount = entries.filter((e) => e.reason === reason).reduce((sum, e) => sum + e.amount, 0);
    if (amount > 0) lines.push({ reason, amount });
  }
  return { lines, total: lines.reduce((sum, l) => sum + l.amount, 0) };
}

/** The game paid the first-game-together coins, so the result names the new buddy. */
export function earnedNewBuddy(lines: readonly CoinLine[]): boolean {
  return lines.some((l) => l.reason === 'new-buddy');
}

function isFirstGameOfVisit(game: Game, at: number, myGames: Game[]): boolean {
  const day = dayKey(at);
  return !myGames.some((other) => {
    const otherAt = playedAt(other);
    return other.id !== game.id && other.courtId === game.courtId && otherAt !== undefined && otherAt < at && dayKey(otherAt) === day;
  });
}

function visitCoins(ledger: CoinEntry[], courtId: string, at: number): CoinEntry[] {
  const day = dayKey(at);
  return ledger.filter((e) => (e.reason === 'check-in' || e.reason === 'new-spot') && e.courtId === courtId && dayKey(e.at) === day);
}
