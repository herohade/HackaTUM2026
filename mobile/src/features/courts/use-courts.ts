import { useQuery } from '@tanstack/react-query';

import snapshot from '@/data/courts-snapshot.json';
import { buildOverpassQuery, courtsFromOverpass, OVERPASS_URLS, type Court } from '@/features/courts/osm';

const SNAPSHOT = snapshot as Court[];
const TIMEOUT_MS = 15000;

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
    return courtsFromOverpass(await res.json());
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
