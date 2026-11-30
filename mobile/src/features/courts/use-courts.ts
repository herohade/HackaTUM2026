import { useQuery } from '@tanstack/react-query';

import cityPoints from '@/data/city-courts.json';
import snapshot from '@/data/courts-snapshot.json';
import {
  buildCourts,
  buildOverpassQuery,
  overpassFailure,
  OVERPASS_URLS,
  type Court,
  type CourtPoint,
  type OverpassResponse,
} from '@/features/courts/osm';
import { apiUrl } from '@/lib/api';

// Both files are written by scripts/fetch-courts.mjs from the same functions.
const SNAPSHOT = snapshot as Court[];
const CITY_POINTS = cityPoints as CourtPoint[];
/**
 * The full Munich query took 17–46 s on public Overpass servers (measured
 * 2026-11-28). The bundled snapshot is on screen meanwhile, so waiting is cheap.
 */
const TIMEOUT_MS = 45000;
/** The backend answers from its cache, so this only guards a hung connection. */
const BACKEND_TIMEOUT_MS = 10000;

/**
 * One cheap call to our backend, which caches the Overpass answer and refreshes
 * it at most once a day (server/src/courts-cache.ts). Null: no backend (demo
 * mode), or it can't answer either.
 */
async function fetchFromBackend(): Promise<Court[] | null> {
  if (!apiUrl) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BACKEND_TIMEOUT_MS);
  try {
    const res = await fetch(`${apiUrl}/courts`, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as { courts?: Court[] };
    if (!Array.isArray(json.courts) || json.courts.length === 0) return null;
    await whenIdle();
    return json.courts;
  } catch (e) {
    console.warn('Backend /courts failed:', e);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFrom(url: string): Promise<Court[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        // overpass-api.de rejects Android's default user agent (okhttp) with 406;
        // its usage policy asks apps to identify themselves anyway.
        'User-Agent': 'munich-sports-app/0.1 (HackaTUM 2026)',
      },
      body: `data=${encodeURIComponent(buildOverpassQuery())}`,
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json: OverpassResponse = await res.json();
    const failure = overpassFailure(json);
    // A timed-out query still answers 200, with only part of the courts.
    if (failure) throw new Error(failure);
    // Building takes the JS thread for a moment (grouping ~1,800 courts), so it
    // waits until nothing is animating or being touched rather than stalling a gesture.
    await whenIdle();
    return buildCourts(json, CITY_POINTS);
  } finally {
    clearTimeout(timer);
  }
}

/** Resolves when the JS thread is idle, or after IDLE_TIMEOUT_MS at the latest. */
function whenIdle(): Promise<void> {
  return new Promise((resolve) => requestIdleCallback(() => resolve(), { timeout: IDLE_TIMEOUT_MS }));
}

/** Upper bound on waiting for idle, so a busy screen still gets the live courts. */
const IDLE_TIMEOUT_MS = 5000;

async function fetchCourts(): Promise<Court[]> {
  // With a backend this is one cheap call; only without one (or when it can't
  // answer either) does the phone ask Overpass itself, which asks an app's users
  // for under ~100 queries a day.
  const cached = await fetchFromBackend();
  if (cached) return cached;
  return fetchFromOverpass();
}

/** Direct from Overpass: the demo-mode path, and the fallback when the backend can't answer either. */
async function fetchFromOverpass(): Promise<Court[]> {
  for (const url of OVERPASS_URLS) {
    try {
      const courts = await fetchFrom(url);
      if (courts.length > 0) return courts;
    } catch (e) {
      console.warn(`Overpass ${url} failed:`, e);
    }
  }
  // Overpass is a free public service and is sometimes slow or rate-limited.
  // The bundled snapshot keeps the app usable (and the demo safe).
  return SNAPSHOT;
}

/**
 * All courts in Munich. Starts with the bundled snapshot so the map is never
 * empty, then swaps in live OSM data once it arrives.
 */
export function useCourts() {
  return useQuery({
    queryKey: ['courts', 'munich'],
    queryFn: fetchCourts,
    placeholderData: SNAPSHOT,
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

export function useCourt(id: string | undefined): Court | undefined {
  const { data } = useCourts();
  return data?.find((c) => c.id === id) ?? SNAPSHOT.find((c) => c.id === id);
}
