import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import { buzzNotice } from '@/components/buzz';
import { useRestoringSession } from '@/features/auth/session';
import { refreshTable, useCommunity } from '@/features/community/store';
import { missingGameView, type MissingGame } from '@/features/games/game-on';
import { opponentOf, type Game, type GameStatus } from '@/features/games/results';
import { useGame, useGames } from '@/features/games/store';
import { t } from '@/features/i18n';
import { ME_ID } from '@/features/profile/store';

/**
 * The longest Game on waits for a games reload before calling an unseen game
 * gone. "Start the game" can be tapped before the reload has brought the game
 * in (the request's answer comes in on its own reload), and a failed reload is
 * retried after 1, 2, 4 and 8 s (community/store.ts RELOAD_RETRY_MS), so a
 * short fixed wait said "Game cancelled" for games that existed.
 */
const JOIN_GRACE_MS = 15_000;

type Presence =
  | { kind: 'here'; game: Game; status: GameStatus }
  | { kind: 'missing'; missing: MissingGame };

/**
 * The game for Game on, or why it isn't there. Tells "still loading" apart
 * from "gone", and "the other player cancelled it while you watched" apart
 * from an old link, so the screen never says "Game cancelled" by mistake.
 * `markCancelledHere` is called just before this phone cancels.
 */
export function useGamePresence(gameId: string | undefined): { presence: Presence; markCancelledHere: () => void } {
  const { game, status } = useGame(gameId);
  const { backend } = useCommunity();
  const restoring = useRestoringSession();
  const seenOpponent = useSeenOpponent(game);
  const joinWindowOpen = useJoinWindow();
  const [cancelledHere, setCancelledHere] = useState(false);

  const presence: Presence =
    game && status
      ? { kind: 'here', game, status }
      : { kind: 'missing', missing: missingGameView({ backend, restoring, seenOpponent, cancelledHere, joinWindowOpen }) };
  useAnnounceCancelledByThem(presence.kind === 'missing' ? presence.missing : null);
  return { presence, markCancelledHere: () => setCancelledHere(true) };
}

/** The opponent's name, remembered from the last time the game was in the store. */
function useSeenOpponent(game: Game | undefined): string | null {
  const [seen, setSeen] = useState<string | null>(null);
  const name = game ? opponentOf(game, ME_ID).name : null;
  // Adjusting state during render (React's pattern for "remember the previous value"): no extra effect pass.
  if (name !== null && name !== seen) setSeen(name);
  return seen;
}

/**
 * True until the games list has been replaced since opening (every reload
 * stores a new array), capped at JOIN_GRACE_MS; also asks for that reload.
 */
function useJoinWindow(): boolean {
  const games = useGames();
  const [gamesAtOpen] = useState(games);
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    refreshTable('games');
    const timer = setTimeout(() => setTimedOut(true), JOIN_GRACE_MS);
    return () => clearTimeout(timer);
  }, []);
  return games === gamesAtOpen && !timedOut;
}

/** A haptic and a spoken note, once, when the other player cancels while you're on Game on. */
function useAnnounceCancelledByThem(missing: MissingGame | null): void {
  const by = missing?.kind === 'cancelled-by-them' ? missing.opponentName : null;
  useEffect(() => {
    if (by === null) return;
    buzzNotice();
    AccessibilityInfo.announceForAccessibility(t('game.cancelledBy', { name: by }));
  }, [by]);
}
