/** Finding courts: nearby counts, search, and list order. Pure. */
import { courtTitle } from '@/features/courts/format';
import { distanceMeters, type Court, type Sport } from '@/features/courts/osm';
import { districtOfCourt } from '@/features/districts/districts';
import { sportNames } from '@/features/i18n';

/** Marienplatz: where distances are measured from when we don't know the user's location. */
export const MUNICH_CENTER = { lat: 48.1374, lon: 11.5755 } as const;

/** "Nearby" on the home screen: walking or a short bike ride. */
export const NEARBY_RADIUS_M = 2000;

type Point = { lat: number; lon: number };

export type PitchCount = {
  count: number;
  /**
   * Some spots don't say how many tables they have (`countKnown` false) and
   * count as their minimum, so the total is "at least" this many.
   */
  atLeast: boolean;
};

/**
 * Pitches of one sport, summed over courts. Counts pitches (`court.count`),
 * not grouped courts, because that's what people see on site.
 */
export function countPitches(courts: Iterable<Court>, sport: Sport): PitchCount {
  let count = 0;
  let atLeast = false;
  for (const c of courts) {
    if (c.sport !== sport) continue;
    count += c.count;
    if (!c.countKnown) atLeast = true;
  }
  return { count, atLeast };
}

/** "12 tables nearby": pitches of one sport within the radius. */
export function countNearby(courts: Court[], sport: Sport, from: Point, radiusM = NEARBY_RADIUS_M): PitchCount {
  // Sport first: the distance is the costly part, and most courts are another sport.
  const near = courts.filter((c) => c.sport === sport && distanceMeters(from.lat, from.lon, c.lat, c.lon) <= radiusM);
  return countPitches(near, sport);
}

/** Every court, people-here-now first (most first), then nearest. Never capped. */
export function sortLiveThenNearest(courts: Court[], liveCounts: Map<string, number>, from: Point): Court[] {
  const distance = new Map(courts.map((c) => [c.id, distanceMeters(from.lat, from.lon, c.lat, c.lon)]));
  return [...courts].sort(
    (a, b) =>
      (liveCounts.get(b.id) ?? 0) - (liveCounts.get(a.id) ?? 0) || (distance.get(a.id) ?? 0) - (distance.get(b.id) ?? 0),
  );
}

/**
 * "Search a park or street": matches the court's name, its sport and its
 * district. OSM rarely names courts, so district names do most of the work.
 */
export function searchCourts(courts: Court[], query: string): Court[] {
  const q = normalize(query);
  if (!q) return courts;
  return courts.filter((c) => haystackOf(c).includes(q));
}

/** Other names people type for a sport, beyond its labels ("streetball" and "basketball" both find the hoops). */
const SEARCH_ALIASES: Partial<Record<Sport, string[]>> = { basketball: ['Basketball', 'Streetball'], soccer: ['Soccer', 'Fussball'] };

/**
 * Each court's normalized search text, built once: the map searches ~1,800
 * courts on every keystroke. Court objects don't change after use-courts
 * builds them, and a new list brings new objects, so the cache can't go stale.
 */
const haystacks = new WeakMap<Court, string>();

function haystackOf(court: Court): string {
  const cached = haystacks.get(court);
  if (cached !== undefined) return cached;
  const district = districtOfCourt(court);
  const words = [courtTitle(court), ...sportNames(court.sport), ...(SEARCH_ALIASES[court.sport] ?? []), district.name, district.short];
  const haystack = normalize(words.join(' '));
  haystacks.set(court, haystack);
  return haystack;
}

function normalize(s: string): string {
  return s
    .toLocaleLowerCase('de-DE')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .trim();
}
