/**
 * Kindl's three intro slides show once per phone, before Welcome. Remembered
 * in this phone's storage; without storage (a private browser tab) they show
 * again next time, which is harmless.
 */
import '@/lib/session-storage';

const STORAGE_KEY = 'come-play.intro-seen';

let seen: boolean | null = null;

export function hasSeenIntro(): boolean {
  if (seen !== null) return seen;
  try {
    seen = globalThis.localStorage?.getItem(STORAGE_KEY) === '1';
  } catch (e) {
    console.warn('Intro flag unreadable; showing the intro:', e);
    seen = false;
  }
  return seen;
}

export function markIntroSeen() {
  seen = true;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, '1');
  } catch (e) {
    console.warn('Intro flag not saved; the intro shows again next start:', e);
  }
}
