/**
 * A tiny external store: one state object, shallow-merge updates, listeners.
 * Each feature keeps its slice in one of these and exposes hooks on top.
 *
 * TODO(backend): every store is in memory on this phone and resets on restart.
 */
import { useSyncExternalStore } from 'react';

export type Store<T extends object> = {
  get: () => T;
  set: (next: Partial<T>) => void;
  subscribe: (listener: () => void) => () => void;
};

export function createStore<T extends object>(initial: T): Store<T> {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set: (next) => {
      state = { ...state, ...next };
      listeners.forEach((l) => l());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export function useStore<T extends object>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

/** Short random id for in-memory records. TODO(backend): the server assigns ids. */
export const uid = () => Math.random().toString(36).slice(2, 10);
