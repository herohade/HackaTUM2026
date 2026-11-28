/**
 * Which game to reopen when the app comes back after being closed or killed
 * mid-game (design "13 Game on"): a game still being played goes back to
 * Game on, a score the other player entered goes to Result to confirm.
 * Pure, and only type imports, so scripts/check-resume.mjs can load it with Node.
 * It doesn't call `gameStatus`, because results.ts has runtime `@/` imports
 * that Node can't resolve.
 */
import type { Game, GameEntry } from './results';

/** Older than this, a game is long over in real life; reopening it would be noise. */
export const RESUME_WINDOW_MS = 3 * 60 * 60 * 1000;

export type ResumeTarget = {
  screen: 'game' | 'result';
  gameId: string;
  courtId: string;
  opponentName: string;
  /** When the game started ('game') or when the other player entered the score ('result'). */
  since: number;
};

/** The game `meId` should be taken back to, newest game first, or null. */
export function pickResume(games: readonly Game[], meId: string, now: number): ResumeTarget | null {
  let newest: { target: ResumeTarget; createdAt: number } | null = null;
  for (const game of games) {
    const target = resumeTargetOf(game, meId, now);
    if (target && (!newest || game.createdAt > newest.createdAt)) newest = { target, createdAt: game.createdAt };
  }
  return newest?.target ?? null;
}

function resumeTargetOf(game: Game, meId: string, now: number): ResumeTarget | null {
  // A disputed game with a decider is settled by the decider, which is its own game.
  if (game.deciderId || !game.players.some((p) => p.id === meId)) return null;
  const step = pendingStep(game, meId);
  if (!step || now - step.since >= RESUME_WINDOW_MS) return null;
  return { ...step, gameId: game.id, courtId: game.courtId, opponentName: opponentName(game, meId) };
}

/** What `meId` still has to do in this game, ignoring the time window. */
function pendingStep(game: Game, meId: string): Pick<ResumeTarget, 'screen' | 'since'> | null {
  const { result } = game;
  if (result.kind === 'open') return { screen: 'game', since: game.createdAt };
  if (result.kind !== 'ranked') return null;
  const theirs = onlyEntryByOther(result.entries, meId);
  return theirs ? { screen: 'result', since: theirs.at } : null;
}

/** The single entry, when the other player made it; you already answered otherwise. */
function onlyEntryByOther(entries: readonly GameEntry[], meId: string): GameEntry | null {
  if (entries.length !== 1) return null;
  const [entry] = entries;
  return entry.by === meId ? null : entry;
}

function opponentName(game: Game, meId: string): string {
  const [a, b] = game.players;
  return a.id === meId ? b.name : a.name;
}
