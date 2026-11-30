/**
 * Client for our own backend (server/ in this repo: Node + SQLite).
 *
 * Set EXPO_PUBLIC_API_URL in mobile/.env.local, e.g. http://192.168.1.20:8787
 * (the `npm start` output in server/ prints the right line). Without it the
 * app runs in demo mode: everything stays on the phone, with made-up activity.
 */
import '@/lib/session-storage';

const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '') || null;
const TOKEN_KEY = 'munich-sports.token';

export const apiEnabled = base != null;

/** The backend's address (no trailing slash); null in demo mode. */
export const apiUrl = base;

/** Your account's session token survives restarts (localStorage is SQLite-backed on phones). None: a guest. */
export const session = {
  get: (): string | null => {
    try {
      return globalThis.localStorage?.getItem(TOKEN_KEY) ?? null;
    } catch {
      return null;
    }
  },
  set: (token: string | null) => {
    try {
      if (token) globalThis.localStorage?.setItem(TOKEN_KEY, token);
      else globalThis.localStorage?.removeItem(TOKEN_KEY);
    } catch {
      // No persistent storage: the account lasts until the app is closed.
    }
  },
};

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const TIMEOUT_MS = 10000;

export async function api<T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  if (!base) throw new Error('EXPO_PUBLIC_API_URL is not set');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const token = session.get();
  try {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    // A body cut off mid-way (the phone switching networks) doesn't parse: an error, so callers retry,
    // not an empty object that later fails as "cannot read property 'map' of undefined".
    const data: unknown = await res.json().catch(() => undefined);
    if (!res.ok) throw new ApiError(res.status, (data as { error?: string } | undefined)?.error ?? `HTTP ${res.status}`);
    if (data === undefined && res.status !== 204) throw new Error(`${method} ${path}: the server's answer was cut off or not JSON`);
    return data as T;
  } finally {
    clearTimeout(timer);
  }
}

/** Where the server serves an uploaded photo (public by its unguessable id). */
export function photoUrl(id: string): string {
  return `${base}/photos/${id}`;
}

export function realtimeUrl(): string {
  if (!base) throw new Error('EXPO_PUBLIC_API_URL is not set');
  return `${base.replace(/^http/, 'ws')}/realtime?token=${encodeURIComponent(session.get() ?? '')}`;
}
