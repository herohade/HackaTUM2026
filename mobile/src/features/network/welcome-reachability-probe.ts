/**
 * Tells React Query's onlineManager (and so `useOnline()`) whether the phone
 * can reach the internet, by checking now and then. Rules and timings are in
 * welcome-reachability.ts.
 *
 * TODO(network): replace with an `expo-network` listener
 * (`onlineManager.setEventListener`), which reacts at once and needs no
 * polling. Not installed: it isn't a pre-approved dependency.
 */
import { onlineManager } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

import {
  afterCheck,
  nextCheckDelay,
  PROBE_TIMEOUT_MS,
  probeUrlFor,
  type Reachability,
} from '@/features/network/welcome-reachability';

const url = probeUrlFor(Platform.OS);

let state: Reachability = { online: onlineManager.isOnline(), failures: 0 };
let watching = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let inFlight: Promise<boolean> | undefined;

/** One request; true when anything answered. */
async function reach(target: string): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    await fetch(target, { method: 'HEAD', cache: 'no-store', signal: controller.signal });
    return true;
  } catch {
    // Not swallowed: a network error or timeout is the answer we're asking for ("offline").
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

async function check(target: string): Promise<boolean> {
  clearTimeout(timer);
  state = afterCheck(state, await reach(target));
  onlineManager.setOnline(state.online);
  scheduleNext();
  return state.online;
}

function scheduleNext() {
  clearTimeout(timer);
  // No checks while the app is in the background; it checks again on return.
  if (!watching || AppState.currentState === 'background') return;
  timer = setTimeout(checkConnectionNow, nextCheckDelay(state));
}

/**
 * "Try again now": checks at once (joining a check already running) and
 * resolves to whether the phone is online. On web it reports the browser's view.
 */
export function checkConnectionNow(): Promise<boolean> {
  if (!url) return Promise.resolve(onlineManager.isOnline());
  inFlight ??= check(url).finally(() => {
    inFlight = undefined;
  });
  return inFlight;
}

/** Starts checking (iOS/Android only) and returns the stop function. Call once, app-wide. */
export function watchConnection(): () => void {
  if (!url || watching) return () => {};
  watching = true;
  const subscription = AppState.addEventListener('change', (next) => {
    if (next === 'active') checkConnectionNow();
    else if (next === 'background') clearTimeout(timer);
  });
  checkConnectionNow();
  return () => {
    watching = false;
    clearTimeout(timer);
    subscription.remove();
  };
}
