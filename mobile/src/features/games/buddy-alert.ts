/**
 * "12 Buddy found" buzzes once per request, not once per screen mount: the
 * screen re-renders every tick, re-mounts on "Find another buddy", and opens
 * again from the Home card. The ids already buzzed are kept in this phone's
 * storage until their request expires, so a restart doesn't buzz again either.
 * Without storage (a private browser tab) they live in memory only, which is
 * harmless.
 */
import '@/lib/session-storage';

import type { RequestPhase } from '@/features/games/match-request';

const STORAGE_KEY = 'come-play.buddy-buzzed';

type Entry = { id: string; expiresAt: number };

let entries: Entry[] | null = null;

/** Buzz when a request first shows as waiting with time left to answer it. */
export function shouldBuzz(input: { phase: RequestPhase; secondsLeft: number; alreadyBuzzed: boolean }): boolean {
  return input.phase === 'waiting' && input.secondsLeft > 1 && !input.alreadyBuzzed;
}

/**
 * A softer buzz when the other phone accepted while you watched: your own tap
 * already gave a haptic, so it only counts when the accept didn't come from here.
 */
export function shouldNoticeAccept(input: { previous: RequestPhase | undefined; phase: RequestPhase; answeredHere: boolean }): boolean {
  return input.previous === 'waiting' && input.phase === 'accepted' && !input.answeredHere;
}

export function hasBuzzed(id: string): boolean {
  return loaded().some((e) => e.id === id);
}

export function markBuzzed(id: string, expiresAt: number): void {
  entries = [...loaded().filter((e) => e.id !== id), { id, expiresAt }];
  save(entries);
}

/** Entries whose request is still open; expired ones can never buzz again, so they go. */
export function liveEntries(all: readonly Entry[], now: number): Entry[] {
  return all.filter((e) => e.expiresAt > now);
}

function loaded(): Entry[] {
  entries = liveEntries(entries ?? read(), Date.now());
  return entries;
}

function read(): Entry[] {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    return raw ? parseEntries(JSON.parse(raw)) : [];
  } catch (e) {
    if (__DEV__) console.warn('Buzzed requests unreadable; a request may buzz again:', e);
    return [];
  }
}

function save(next: Entry[]): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch (e) {
    if (__DEV__) console.warn('Buzzed requests not saved; a request may buzz again after a restart:', e);
  }
}

/** Storage is outside this code's control (an older build, a hand edit): keep only well-formed entries. */
function parseEntries(value: unknown): Entry[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isEntry);
}

function isEntry(value: unknown): value is Entry {
  if (typeof value !== 'object' || value === null) return false;
  const e = value as Record<string, unknown>;
  return typeof e.id === 'string' && typeof e.expiresAt === 'number';
}
