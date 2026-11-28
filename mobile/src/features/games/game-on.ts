/**
 * Decisions for design "13 Game on" that don't depend on React: what to say
 * when the game isn't in the store, and where "Cancel game" lands.
 */
import type { BackendStatus } from '@/features/community/store';
import type { cancelGame } from '@/features/games/store';

/**
 * Why Game on has no game to show:
 * - joining: it's still loading (cold start, a saved session being restored, or "Start the game" tapped before the games reload landed)
 * - cancelled-by-them: it was on screen and the other player cancelled it
 * - unreachable: the server can't be reached, so nothing is known
 * - cancelled: gone, for any other reason (an old link, cancelled earlier)
 */
export type MissingGame =
  | { kind: 'joining' }
  | { kind: 'cancelled-by-them'; opponentName: string }
  | { kind: 'unreachable' }
  | { kind: 'cancelled' };

export type MissingGameInput = {
  backend: BackendStatus;
  /** The saved session is still being checked with the server; until then the backend reads 'signed-out'. */
  restoring: boolean;
  /** The opponent's name once the game was on screen during this visit; null if it never was. */
  seenOpponent: string | null;
  /** This phone tapped "Cancel game". */
  cancelledHere: boolean;
  /** Until the games have been reloaded once since opening (or a cap runs out): the game may still be on its way. */
  joinWindowOpen: boolean;
};

export function missingGameView({ backend, restoring, seenOpponent, cancelledHere, joinWindowOpen }: MissingGameInput): MissingGame {
  // A browser reload or a deep link at cold start opens Game on before the session is back.
  if (restoring) return { kind: 'joining' };
  // Only server data proves the other player did it; signing out also empties the store.
  if (seenOpponent !== null && !cancelledHere && backend === 'online') return { kind: 'cancelled-by-them', opponentName: seenOpponent };
  if (backend === 'connecting') return { kind: 'joining' };
  if (backend === 'online' && seenOpponent === null && joinWindowOpen) return { kind: 'joining' };
  if (backend === 'error') return { kind: 'unreachable' };
  return { kind: 'cancelled' };
}

/**
 * After "Cancel game": home, as the design does. When a result came in first
 * the game can't be cancelled any more, so Result shows where it stands.
 */
export function cancelDestination(result: ReturnType<typeof cancelGame>): 'home' | 'result' {
  if (!result.ok && result.reason === 'has-result') return 'result';
  return 'home';
}

/** "m:ss" of the time played; a phone clock behind the server's shows 0:00 rather than a negative time. */
export function clockText(elapsedMs: number): string {
  const secs = Math.max(0, Math.floor(elapsedMs / 1000));
  return `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
}
