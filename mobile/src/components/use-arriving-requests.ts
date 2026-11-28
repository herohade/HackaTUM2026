import { router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';

import type { BuddyRequest } from '@/features/games/requests';
import { usePendingRequests } from '@/features/games/store';
import { isSignedIn } from '@/features/profile/profile';
import { useProfile, useSettings } from '@/features/profile/store';

/**
 * Whether the screen you're on handles requests itself: "Nobody here yet"
 * opens its spot's request, and a request screen still waiting for your
 * answer shouldn't be covered. A request screen that already shows "You're
 * on!" or "No worries" can be.
 */
function busyWithRequest(pathname: string, pending: BuddyRequest[]): boolean {
  if (pathname.startsWith('/nobody-here/')) return true;
  const shown = shownRequestId(pathname);
  return shown !== undefined && pending.some((r) => r.id === shown);
}

/** The request id of a request screen's path, else undefined. */
function shownRequestId(pathname: string): string | undefined {
  return /^\/request\/([^/]+)$/.exec(pathname)?.[1];
}

/**
 * A buddy request that arrived on its own (a regular turned up while you
 * waited) opens wherever you are, because it runs out in seconds. Requests
 * you found yourself are opened by the screen that found them. With "Match
 * requests" off, or while just looking (no profile), it doesn't open by
 * itself. While the current screen is busy with another request it waits and
 * tries again when you move on. Mounted once, in the root layout.
 */
export function useOpenArrivingRequests() {
  const pending = usePendingRequests();
  const pathname = usePathname();
  const { requests: requestsWanted } = useSettings();
  const signedIn = isSignedIn(useProfile());
  const handled = useRef(new Set<string>());

  useEffect(() => {
    if (!requestsWanted || !signedIn) return;
    const next = pending.find((r) => r.origin === 'arrived' && !handled.current.has(r.id));
    if (!next || busyWithRequest(pathname, pending)) return;
    handled.current.add(next.id);
    router.push({ pathname: '/request/[id]', params: { id: next.id } });
  }, [pending, pathname, requestsWanted, signedIn]);
}
