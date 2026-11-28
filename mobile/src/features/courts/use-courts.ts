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

// Both files are written by scripts/fetch-courts.mjs from the same functions.
const SNAPSHOT = snapshot as Court[];
const CITY_POINTS = cityPoints as CourtPoint[];
/**
 * The full Munich query took 17–46 s on public Overpass servers (measured
 * 2026-11-28). The bundled snapshot is on screen meanwhile, so waiting is cheap.
 */
const TIMEOUT_MS = 45000;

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
    return buildCourts(json, CITY_POINTS);
  } finally {
    clearTimeout(timer);
  }
}

async function fetchCourts(): Promise<Court[]> {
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
