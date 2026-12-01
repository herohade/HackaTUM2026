/**
 * Where the session token is kept in the browser: `localStorage`. Phones use
 * the system's secure storage instead (token-storage.native.ts).
 */
export const tokenStorage = {
  get(key: string): string | null {
    try {
      return globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  },
  set(key: string, token: string | null) {
    try {
      if (token) globalThis.localStorage?.setItem(key, token);
      else globalThis.localStorage?.removeItem(key);
    } catch {
      // No persistent storage: the account lasts until the page is closed.
    }
  },
};
