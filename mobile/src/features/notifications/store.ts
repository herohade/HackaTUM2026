/**
 * In-app notifications feed, in memory. TODO(backend): the server keeps the
 * feed and pushes new items; this phone only marks them read.
 */
import { useMemo } from 'react';

import { groupFeed, unreadCount, type FeedItem, type FeedPayload } from '@/features/notifications/feed';
import { createStore, uid, useStore } from '@/features/store/create-store';

const store = createStore<{ items: FeedItem[] }>({ items: [] });

/** Adds an item to the feed. Returns its id. */
export function pushFeed(payload: FeedPayload, at = Date.now()): string {
  const id = uid();
  store.set({ items: [{ ...payload, id, at, read: false }, ...store.get().items] });
  return id;
}

export function markRead(id: string) {
  store.set({ items: store.get().items.map((i) => (i.id === id && !i.read ? { ...i, read: true } : i)) });
}

export function markAllRead() {
  store.set({ items: store.get().items.map((i) => (i.read ? i : { ...i, read: true })) });
}

/** Marks the feed item about a match request read, e.g. after answering it elsewhere. */
export function markRequestRead(requestId: string) {
  store.set({
    items: store.get().items.map((i) => (i.kind === 'match-request' && i.requestId === requestId ? { ...i, read: true } : i)),
  });
}

export function hasFeedItem(match: (item: FeedItem) => boolean): boolean {
  return store.get().items.some(match);
}

export function useFeed(): FeedItem[] {
  return useStore(store).items;
}

export function useGroupedFeed(now: number) {
  const items = useFeed();
  return useMemo(() => groupFeed(items, now), [items, now]);
}

export function useUnreadCount(): number {
  const items = useFeed();
  return useMemo(() => unreadCount(items), [items]);
}
