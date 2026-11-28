/**
 * The user's location, shared by every screen: permission is asked once,
 * however many components read it. While the app is in the foreground the
 * position is watched, so the 150 m check-in rule judges where you are now,
 * not where you opened the app. The watch stops in the background and starts
 * again (with a permission re-check, e.g. after the user turned location on in
 * Settings) when the app comes back.
 */
import * as Linking from 'expo-linking';
import * as Location from 'expo-location';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { createStore, useStore } from '@/features/store/create-store';

export type LatLon = { lat: number; lon: number };

export type LocationState =
  /** Haven't asked the OS yet. */
  | { status: 'checking' }
  /** The user said no. `canAskAgain` false means only Settings can change it. */
  | { status: 'denied'; canAskAgain: boolean }
  /** Allowed, but location services are switched off on the phone. */
  | { status: 'off' }
  /** Allowed, waiting for a position. */
  | { status: 'locating' }
  | { status: 'located'; position: LatLon };

/** Walking across a park moves you this far before the position updates. */
const WATCH_DISTANCE_METRES = 25;

const store = createStore<{ location: LocationState }>({ location: { status: 'checking' } });
let started = false;
/** The running position watch; null while the app is in the background or not allowed. */
let watch: Promise<Location.LocationSubscription> | null = null;

function set(location: LocationState) {
  store.set({ location });
}

function toLatLon(fix: Location.LocationObject): LatLon {
  return { lat: fix.coords.latitude, lon: fix.coords.longitude };
}

function startWatching() {
  if (watch) return;
  const starting = Location.watchPositionAsync(
    { accuracy: Location.Accuracy.Balanced, distanceInterval: WATCH_DISTANCE_METRES },
    (fix) => set({ status: 'located', position: toLatLon(fix) }),
    (reason) => console.warn('Location watch error:', reason),
  );
  watch = starting;
  // A watch that couldn't start is dropped, so the next `locate` tries again.
  starting.catch((e: unknown) => {
    console.warn('Location watch unavailable:', e);
    if (watch === starting) watch = null;
  });
}

function stopWatching() {
  const running = watch;
  watch = null;
  running?.then((sub) => sub.remove()).catch(() => {
    // Already reported by startWatching's catch; nothing is running to stop.
  });
}

async function locate(ask: boolean) {
  const permission = ask ? await Location.requestForegroundPermissionsAsync() : await Location.getForegroundPermissionsAsync();
  if (permission.status !== 'granted') {
    stopWatching();
    set({ status: 'denied', canAskAgain: permission.canAskAgain });
    return;
  }
  if (!(await Location.hasServicesEnabledAsync())) {
    stopWatching();
    set({ status: 'off' });
    return;
  }
  const current = store.get().location;
  if (current.status !== 'located') set({ status: 'locating' });
  startWatching();
  const last = await Location.getLastKnownPositionAsync();
  if (last && store.get().location.status !== 'located') set({ status: 'located', position: toLatLon(last) });
  const fresh = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  set({ status: 'located', position: toLatLon(fresh) });
}

function warnUnavailable(e: unknown) {
  console.warn('Location unavailable:', e);
}

function start() {
  if (started) return;
  started = true;
  locate(true).catch(warnUnavailable);
  AppState.addEventListener('change', (next) => {
    if (next === 'active') locate(false).catch(warnUnavailable);
    else stopWatching();
  });
}

/**
 * Asks for a fresh position without prompting. Called when a check-in was
 * refused as too far or still locating, so a failed or old fix (e.g. a GPS
 * timeout that left the status on 'locating') is retried on the next try.
 */
export function refreshLocation() {
  locate(false).catch(warnUnavailable);
}

/**
 * "Turn on location": asks again when the OS still allows it, otherwise opens
 * this app's Settings page (the foreground re-check picks up the change).
 */
export async function requestLocation(): Promise<void> {
  const current = store.get().location;
  const settingsOnly = (current.status === 'denied' && !current.canAskAgain) || current.status === 'off';
  if (settingsOnly && process.env.EXPO_OS !== 'web') {
    await Linking.openSettings();
    return;
  }
  await locate(true).catch(warnUnavailable);
}

export function useLocation(): LocationState {
  useEffect(start, []);
  return useStore(store).location;
}

/** The user's position, or null if unknown / permission denied. */
export function useUserLocation(): LatLon | null {
  const location = useLocation();
  return location.status === 'located' ? location.position : null;
}
