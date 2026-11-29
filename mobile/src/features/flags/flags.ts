/**
 * Feature flags: switch features on and off per device in Developer settings
 * (Profile → App → Developer settings). Saved on the device, so they survive restarts.
 *
 * Add a flag: add an entry to FLAGS, then read it with useFlag('name').
 */
import '@/lib/session-storage';

import { useSyncExternalStore } from 'react';

export const FLAGS = {
  courtPhotos: {
    label: 'Court photos',
    description: 'Photos on each court page: from OpenStreetMap where linked, plus photos members upload.',
    default: true,
  },
} as const satisfies Record<string, { label: string; description: string; default: boolean }>;

export type Flag = keyof typeof FLAGS;

const KEY = 'munich-sports.flags';
const listeners = new Set<() => void>();

function load(): Record<Flag, boolean> {
  const defaults = Object.fromEntries(Object.entries(FLAGS).map(([k, v]) => [k, v.default])) as Record<Flag, boolean>;
  try {
    const saved = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}') as Partial<Record<Flag, boolean>>;
    for (const k of Object.keys(defaults) as Flag[]) if (typeof saved[k] === 'boolean') defaults[k] = saved[k];
  } catch {
    // unreadable storage: use defaults
  }
  return defaults;
}

let flags = load();

export function setFlag(flag: Flag, on: boolean) {
  flags = { ...flags, [flag]: on };
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(flags));
  } catch {
    // not persisted; still applies until the app restarts
  }
  listeners.forEach((l) => l());
}

export function resetFlags() {
  try {
    globalThis.localStorage?.removeItem(KEY);
  } catch {
    // ignore
  }
  flags = load();
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useFlags(): Record<Flag, boolean> {
  return useSyncExternalStore(subscribe, () => flags, () => flags);
}

export function useFlag(flag: Flag): boolean {
  return useFlags()[flag];
}
