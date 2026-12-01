/**
 * "Pick your home spot" (design: Onboarding.dc.html): the spots near you,
 * filtered by what you play. Pure.
 */
import { amountLabel } from '@/features/courts/format';
import { hereNowLabel } from '@/features/courts/map-spots';
import { distanceMeters, type Court, type Sport } from '@/features/courts/osm';
import { numberFormat, sportLabel, t } from '@/features/i18n';
import type { LatLon, LocationState } from '@/features/location/use-location';

/** The design's three toggles. "Anything" lifts the filter. */
export type SportChoice = 'table_tennis' | 'basketball' | 'anything';

export const SPORT_CHOICES: readonly { choice: SportChoice; label: string }[] = [
  {
    choice: 'table_tennis',
    get label() {
      return sportLabel('table_tennis');
    },
  },
  {
    choice: 'basketball',
    get label() {
      return sportLabel('basketball');
    },
  },
  {
    choice: 'anything',
    get label() {
      return t('homePick.anything');
    },
  },
];

/** Starts on "Anything": the app has no favourite sport. (The design started with table tennis on.) */
export const DEFAULT_SPORT_CHOICES: ReadonlySet<SportChoice> = new Set<SportChoice>(['anything']);

/** Spots shown at first, and how many "Show more spots" adds. */
export const SPOTS_PAGE = 3;
/** Past this, the map is the better tool. */
export const MAX_SPOTS = 12;

/** Nothing picked counts as "Anything": an empty list helps nobody. */
export function sportMatches(choices: ReadonlySet<SportChoice>, sport: Sport): boolean {
  if (choices.size === 0 || choices.has('anything')) return true;
  return (choices as ReadonlySet<string>).has(sport);
}

/**
 * "Anything" and the sports exclude each other: picking a sport turns "Anything" off, picking
 * "Anything" turns the sports off, and with the last sport off "Anything" is on again. So the
 * toggles always show what the list is filtered by.
 */
export function toggleChoice(choices: ReadonlySet<SportChoice>, choice: SportChoice): Set<SportChoice> {
  if (choice === 'anything') return new Set<SportChoice>(['anything']);
  const next = new Set(choices);
  next.delete('anything');
  if (next.has(choice)) next.delete(choice);
  else next.add(choice);
  if (next.size === 0) next.add('anything');
  return next;
}

export type SpotOption = { court: Court; meters: number; hereNow: number };

/** One court as a row: its distance from `from` and how many are there now. */
export function spotOption(court: Court, from: LatLon, liveCounts: ReadonlyMap<string, number>): SpotOption {
  return { court, meters: distanceMeters(from.lat, from.lon, court.lat, court.lon), hereNow: liveCounts.get(court.id) ?? 0 };
}

/** The `limit` nearest spots of the chosen sports. One pass over every court, then a sort of the matches. */
export function nearestSpots(
  courts: readonly Court[],
  from: LatLon,
  choices: ReadonlySet<SportChoice>,
  liveCounts: ReadonlyMap<string, number>,
  limit: number,
): SpotOption[] {
  const matches: SpotOption[] = [];
  for (const court of courts) {
    if (sportMatches(choices, court.sport)) matches.push(spotOption(court, from, liveCounts));
  }
  return matches.sort((a, b) => a.meters - b.meters).slice(0, limit);
}

/**
 * The list with the picked spot kept in it. Walking re-sorts the nearest
 * spots and a sport toggle can filter the pick out; without this the radio
 * would silently move to another spot, and so to another district team.
 */
export function withPicked(options: SpotOption[], picked: SpotOption | undefined): SpotOption[] {
  if (!picked || options.some((o) => o.court.id === picked.court.id)) return options;
  return [...options, picked];
}

/**
 * Where "near" is measured from. `waiting` shows skeletons, so the rows don't
 * jump from Marienplatz to you once the fix arrives. `center` is Marienplatz;
 * `final` means no fix can come (location denied or off), as opposed to a fix
 * that is only taking long.
 */
export type NearFrom = { kind: 'waiting' } | { kind: 'you'; position: LatLon } | { kind: 'center'; final: boolean };

export function nearFrom(location: LocationState, gaveUpWaiting: boolean): NearFrom {
  if (location.status === 'located') return { kind: 'you', position: location.position };
  if (location.status === 'denied' || location.status === 'off') return { kind: 'center', final: true };
  return gaveUpWaiting ? { kind: 'center', final: false } : { kind: 'waiting' };
}

/**
 * The checked spot: the one the user tapped, else the nearest. Only a tap is
 * locked in. The untouched preselection follows the list, because the first
 * fix can be a stale cached one and "Use my location" moves the list from
 * Marienplatz to you; locking either would save a home and team nobody chose.
 */
export function selectedSpot(near: NearFrom, nearest: SpotOption[], tapped: SpotOption | undefined): SpotOption | undefined {
  if (tapped) return tapped;
  if (near.kind === 'waiting') return undefined;
  return nearest[0];
}

/** "350 m", "1.2 km": short, since the row says nothing else about distance. */
export function shortDistance(meters: number): string {
  return meters < 1000 ? `${Math.max(10, Math.round(meters / 10) * 10)} m` : `${numberFormat({ minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(meters / 1000)} km`;
}

/** The row's second line: "350 m · 2 tables · 4 here now". Distance only when we know where you are. */
export function spotMeta(option: SpotOption, located: boolean): string {
  const parts = [amountLabel(option.court), option.hereNow > 0 ? hereNowLabel(option.hereNow) : t('homePick.quiet')];
  if (located) parts.unshift(shortDistance(option.meters));
  return parts.join(' · ');
}
