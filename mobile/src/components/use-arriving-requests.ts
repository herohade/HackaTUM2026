import { router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';

import type { BuddyRequest } from '@/features/games/requests';
import { usePendingRequests } from '@/features/games/store';
import { isSignedIn } from '@/features/profile/profile';
import { useProfile, useSettings } from '@/features/profile/store';

/**
 * Request screens whose path id now shows another request: the server handed
 * back a request that already existed in place of the one this phone created
 * (games/store.ts aliases it, which it doesn't export). Path id → shown id.
 */
const shownUnderPath = new Map<string, string>();

/**
 * Called by "12 Buddy found" with the id it was opened under and the id it
 * shows. Effects run child-first, so this is noted before the root layout's
 * effect below looks at the same store update.
 */
export function useNoteShownRequest(pathId: string, shownId: string) {
  useEffect(() => {
    if (pathId === shownId) return;
    shownUnderPath.set(pathId, shownId);
    return () => {
      shownUnderPath.delete(pathId);
    };
  }, [pathId, shownId]);
}

/**
 * Whether the screen you're on handles requests itself or must not be
 * covered: "Nobody here yet" opens its spot's request, a request screen still
 * waiting for your answer shouldn't be covered, and neither should a game in
 * progress (the request stays reachable from the Home card and the feed). A
 * request screen that already shows "You're on!" or "No worries" can be.
 */
function busyWithRequest(pathname: string, pending: BuddyRequest[], shownAs: ReadonlyMap<string, string>): boolean {
  if (pathname.startsWith('/nobody-here/') || pathname.startsWith('/game/')) return true;
  const pathId = requestPathId(pathname);
  if (pathId === undefined) return false;
  const shown = shownAs.get(pathId) ?? pathId;
  return pending.some((r) => r.id === shown);
}

/** The request id of a request screen's path, else undefined. */
function requestPathId(pathname: string): string | undefined {
  return /^\/request\/([^/]+)$/.exec(pathname)?.[1];
}

/**
 * A buddy request that arrived on its own (a regular turned up while you
 * waited) opens wherever you are, because it runs out in seconds. Requests
 * you found yourself are opened by the screen that found them. With "Match
 * requests" off, or while just looking (no profile), it doesn't open by
 * itself. While the current screen is busy (another request, a game) it waits
 * and tries again when you move on. "12 Buddy found" buzzes when it opens.
 * Mounted once, in the root layout.
 */
export function useOpenArrivingRequests() {
  const pending = usePendingRequests();
  const pathname = usePathname();
  const { requests: requestsWanted } = useSettings();
  const signedIn = isSignedIn(useProfile());
  const handled = useRef(new Set<string>());

  useEffect(() => {
    if (!requestsWanted || !signedIn) return;
    // A request already on screen under another id was seen: never open it a second time.
    for (const shown of shownUnderPath.values()) handled.current.add(shown);
    const next = pending.find((r) => r.origin === 'arrived' && !handled.current.has(r.id));
    if (!next || busyWithRequest(pathname, pending, shownUnderPath)) return;
    handled.current.add(next.id);
    router.push({ pathname: '/request/[id]', params: { id: next.id } });
  }, [pending, pathname, requestsWanted, signedIn]);
}
