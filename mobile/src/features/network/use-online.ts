/**
 * Online / offline, from React Query's onlineManager.
 *
 * On web this follows the browser's online/offline events. On iOS/Android
 * React Query can't see the network by itself and always reports online until
 * a network listener is wired in: TODO(network) add `expo-network` (needs
 * `npx expo install expo-network`, not added yet) and call
 * `onlineManager.setEventListener` with it.
 */
import { onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

import { createStore, useStore } from '@/features/store/create-store';

const subscribe = (listener: () => void) => onlineManager.subscribe(listener);
const isOnline = () => onlineManager.isOnline();

export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, isOnline, isOnline);
}

/** When the connection dropped, or null while online. For "saved, waiting to send". */
const since = createStore<{ offlineSince: number | null }>({ offlineSince: isOnline() ? null : Date.now() });
onlineManager.subscribe((online) => {
  since.set({ offlineSince: online ? null : (since.get().offlineSince ?? Date.now()) });
});

export function useOfflineSince(): number | null {
  return useStore(since).offlineSince;
}

/** Runs `task` now when online, else once, as soon as the connection is back. For stores, not screens. */
export function runWhenOnline(task: () => void): void {
  if (isOnline()) {
    task();
    return;
  }
  const unsubscribe = onlineManager.subscribe((online) => {
    if (!online) return;
    unsubscribe();
    task();
  });
}
