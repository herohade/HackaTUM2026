import { router, usePathname } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { AppState } from 'react-native';

import { type BackendStatus, onCommunityStop, refreshTable, useCommunity, useNow } from '@/features/community/store';
import { pickResume, type ResumeTarget } from '@/features/games/resume';
import { useMyGames } from '@/features/games/store';
import { isSignedIn } from '@/features/profile/profile';
import { ME_ID, useProfile } from '@/features/profile/store';

/**
 * Whether the start-up check already ran. Module-level so it survives Home
 * re-mounting: the app opens a running game by itself once per start, and
 * after that only the Home card offers it.
 */
let resumeChecked = false;

// A new account on this phone gets its own start-up check.
onCommunityStop(() => {
  resumeChecked = false;
});

/**
 * Your games are in the store: loaded from the server ('online'), or the
 * demo's own games ('off'). Before that an empty list would mean "nothing to
 * resume" when it only means "not loaded yet".
 */
function gamesLoaded(backend: BackendStatus): boolean {
  return backend === 'online' || backend === 'off';
}

/** The game you should go back to (Game on or Result), or null. */
export function useResumeTarget(): ResumeTarget | null {
  const { backend } = useCommunity();
  const games = useMyGames();
  const now = useNow(30_000);
  const loaded = gamesLoaded(backend);
  return useMemo(() => (loaded ? pickResume(games, ME_ID, now) : null), [loaded, games, now]);
}

export function openResumeTarget(t: ResumeTarget): void {
  if (t.screen === 'game') {
    router.push({ pathname: '/game/[id]', params: { id: t.gameId } });
  } else {
    router.push({ pathname: '/result/[id]', params: { id: t.gameId } });
  }
}

type StartupCheck = { checked: boolean; signedIn: boolean; backend: BackendStatus; pathname: string; hasTarget: boolean };

/**
 * wait: not signed in or games not loaded yet. open: reopen the game now.
 * done: the check is over for this app start, with nothing opened.
 * Decided once, the moment the games are in: a player who already left Home
 * by then chose where to go, and a later visit to Home (say, Back from the
 * game they just played) must not throw them into a game again.
 */
function startupResume(s: StartupCheck): 'wait' | 'open' | 'done' {
  if (s.checked) return 'done';
  if (!s.signedIn || !gamesLoaded(s.backend)) return 'wait';
  // Only from Home, so a screen the player opened (or a deep link) is never covered.
  return s.hasTarget && s.pathname === '/' ? 'open' : 'done';
}

/**
 * After a restart (force-stop, crash, phone off), opens the running game, or
 * Result when the other player entered the score, once per app start. Also
 * reloads games and requests when the app comes back to the foreground.
 * Mounted once, in the root layout.
 */
export function useResumeGame(): void {
  const target = useResumeTarget();
  const { backend } = useCommunity();
  const signedIn = isSignedIn(useProfile());
  const pathname = usePathname();

  useEffect(() => {
    const next = startupResume({ checked: resumeChecked, signedIn, backend, pathname, hasTarget: target !== null });
    if (next === 'wait') return;
    // Set even with nothing to resume: a game that starts later is not a restart.
    resumeChecked = true;
    if (next === 'open' && target) openResumeTarget(target);
  }, [target, backend, signedIn, pathname]);

  useReloadPlayOnForeground();
}

/**
 * The realtime socket only reconnects after 30 s without a message, so a short
 * screen-off can miss the other player scoring or cancelling. A no-op in demo
 * mode (refreshTable checks).
 */
function useReloadPlayOnForeground(): void {
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      refreshTable('games');
      refreshTable('buddyRequests');
    });
    return () => subscription.remove();
  }, []);
}
