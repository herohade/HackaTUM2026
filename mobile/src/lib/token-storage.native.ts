/**
 * Where the session token is kept on phones: the system's secure storage
 * (Android Keystore, iOS Keychain) through expo-secure-store, instead of the
 * unencrypted SQLite file behind `localStorage`.
 *
 * Reads and writes are synchronous for the callers (lib/api.ts reads the token
 * for every request), so the value is read from the secure storage once and
 * then held in memory.
 */
import * as SecureStore from 'expo-secure-store';

import '@/lib/session-storage';

/** `undefined`: not read yet. */
let cached: string | null | undefined;

/** Versions before this one kept the token in localStorage; it moves over on the first read. */
function takeFromOldStorage(key: string): string | null {
  try {
    const old = globalThis.localStorage?.getItem(key) ?? null;
    if (old) {
      SecureStore.setItem(key, old);
      globalThis.localStorage?.removeItem(key);
    }
    return old;
  } catch {
    return null;
  }
}

export const tokenStorage = {
  get(key: string): string | null {
    if (cached !== undefined) return cached;
    try {
      cached = SecureStore.getItem(key) ?? takeFromOldStorage(key);
    } catch (e) {
      // The secure storage can't be read (rare: a broken keystore). A guest until the next log-in.
      console.warn('Secure storage unavailable:', e);
      cached = null;
    }
    return cached;
  },
  set(key: string, token: string | null) {
    cached = token;
    try {
      if (token) SecureStore.setItem(key, token);
      else SecureStore.deleteItemAsync(key).catch((e: unknown) => console.warn('Could not remove the saved session:', e));
      // Nothing of it stays in the old place.
      globalThis.localStorage?.removeItem(key);
    } catch (e) {
      // Not saved: the account lasts until the app is closed.
      console.warn('Secure storage unavailable:', e);
    }
  },
};
