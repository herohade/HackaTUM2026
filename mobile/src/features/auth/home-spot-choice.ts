/**
 * "Pick your home spot" (design: Onboarding.dc.html): the spots near you,
 * filtered by what you play. Pure.
 */
import { distanceMeters, type Court, type Sport } from '@/features/courts/osm';
import { SPORTS } from '@/features/courts/sports';

/** The design's three toggles. "Anything" lifts the filter. */
export type SportChoice = 'table_tennis' | 'basketball' | 'anything';

export const SPORT_CHOICES: readonly { choice: SportChoice; label: string }[] = [
  { choice: 'table_tennis', label: 'Table tennis' },
  { choice: 'basketball', label: 'Streetball' },
  { choice: 'anything', label: 'Anything' },
];

/** The design starts with table tennis on. */
export const DEFAULT_SPORT_CHOICES: ReadonlySet<SportChoice> = new Set<SportChoice>(['table_tennis']);

/** Spots shown at first, and how many "Show more spots" adds. */
export const SPOTS_PAGE = 3;
/** Past this, the map is the better tool. */
export const MAX_SPOTS = 12;

/** Nothing picked counts as "Anything": an empty list helps nobody. */
export function sportMatches(choices: ReadonlySet<SportChoice>, sport: Sport): boolean {
  if (choices.size === 0 || choices.has('anything')) return true;
  return (choices as ReadonlySet<string>).has(sport);
}

export function toggleChoice(choices: ReadonlySet<SportChoice>, choice: SportChoice): Set<SportChoice> {
  const next = new Set(choices);
  if (next.has(choice)) next.delete(choice);
  else next.add(choice);
  return next;
}

export type SpotOption = { court: Court; meters: number; hereNow: number };

/** The `limit` nearest spots of the chosen sports. One pass over every court, then a sort of the matches. */
export function nearestSpots(
  courts: readonly Court[],
  from: { lat: number; lon: number },
  choices: ReadonlySet<SportChoice>,
  liveCounts: ReadonlyMap<string, number>,
  limit: number,
): SpotOption[] {
  const matches: SpotOption[] = [];
  for (const court of courts) {
    if (!sportMatches(choices, court.sport)) continue;
    matches.push({ court, meters: distanceMeters(from.lat, from.lon, court.lat, court.lon), hereNow: liveCounts.get(court.id) ?? 0 });
  }
  return matches.sort((a, b) => a.meters - b.meters).slice(0, limit);
}

/** "350 m", "1.2 km": short, since the row says nothing else about distance. */
export function shortDistance(meters: number): string {
  return meters < 1000 ? `${Math.max(10, Math.round(meters / 10) * 10)} m` : `${(meters / 1000).toFixed(1)} km`;
}

/** "2 tables", or "tables" when the city's list doesn't say how many. */
function pitches(court: Court): string {
  const [one, many] = SPORTS[court.sport].unit;
  if (!court.countKnown) return many;
  return `${court.count} ${court.count === 1 ? one : many}`;
}

/** The row's second line: "350 m · 2 tables · 4 here now". Distance only when we know where you are. */
export function spotMeta(option: SpotOption, located: boolean): string {
  const parts = [pitches(option.court), option.hereNow > 0 ? `${option.hereNow} here now` : 'quiet right now'];
  if (located) parts.unshift(shortDistance(option.meters));
  return parts.join(' · ');
}
