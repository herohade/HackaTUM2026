/**
 * What the map shows and says about spots: filters, the sheet's details line,
 * the busiest spot and directions. Pure.
 */
import { CHECK_IN_RADIUS_M } from '@/features/community/check-in';
import type { Access } from '@/features/community/facts';
import { amountLabel, formatDistance, spotName } from '@/features/courts/format';
import { searchCourts } from '@/features/courts/nearby';
import { distanceMeters, type Court, type Sport } from '@/features/courts/osm';
import { SPORT_ORDER } from '@/features/courts/sports';
import { districtOfCourt } from '@/features/districts/districts';
import { sportInSentence, t } from '@/features/i18n';

type Point = { lat: number; lon: number };

/**
 * The map's filter chips. Live and sports combine; "My spots" narrows to
 * communities you joined. Several sports can be on at once; none means all.
 */
export type SpotFilters = { liveOnly: boolean; sports: readonly Sport[]; mineOnly: boolean };

/**
 * Nothing filtered. The design shows "Live now" switched on, but with real data
 * only a handful of spots are live, so the map opens on every spot.
 */
export const NO_FILTERS: SpotFilters = { liveOnly: false, sports: [], mineOnly: false };

type VisibleInput = {
  filters: SpotFilters;
  query: string;
  liveCounts: Map<string, number>;
  joined: Set<string>;
  /** What people voted (or OSM says); private spots are never shown. */
  access: Map<string, Access>;
};

/** Every spot that passes the filters and the search. Never capped. */
export function visibleSpots(courts: Court[], { filters, query, liveCounts, joined, access }: VisibleInput): Court[] {
  const kept = courts.filter(
    (c) =>
      access.get(c.id) !== 'private' &&
      (!filters.liveOnly || (liveCounts.get(c.id) ?? 0) > 0) &&
      (filters.sports.length === 0 || filters.sports.includes(c.sport)) &&
      (!filters.mineOnly || joined.has(c.id)),
  );
  return searchCourts(kept, query);
}

export function isFiltered(filters: SpotFilters, query: string): boolean {
  return filters.liveOnly || filters.sports.length > 0 || filters.mineOnly || query.trim() !== '';
}

/** A sport chip: adds the sport to the filter, or takes it out again. */
export function toggleSport(filters: SpotFilters, sport: Sport): SpotFilters {
  const sports = filters.sports.includes(sport) ? filters.sports.filter((s) => s !== sport) : [...filters.sports, sport];
  return { ...filters, sports };
}

/** How many spots each sport has (all spots, before filtering), for the chips' spoken labels. */
export function countBySport(courts: Court[]): Map<Sport, number> {
  const counts = new Map<Sport, number>();
  for (const c of courts) counts.set(c.sport, (counts.get(c.sport) ?? 0) + 1);
  return counts;
}

/** What the map says when the search or filters leave no spots. */
export function nothingMatchesMessage(filters: SpotFilters, query: string): string {
  const q = query.trim();
  if (q) return t('map.noMatchQuery', { query: q });
  if (filters.liveOnly && filters.sports.length === 1) return t('map.nobodyPlayingSport', { sport: sportInSentence(filters.sports[0]) });
  if (filters.liveOnly && filters.sports.length > 1) return t('map.nobodyPlayingSports');
  if (filters.liveOnly) return t('map.nobodyPlaying');
  return t('map.noMatchFilters');
}

/** Sport chips, in the usual order, only for sports that have spots. */
export function sportsOnMap(courts: Court[]): Sport[] {
  const present = new Set(courts.map((c) => c.sport));
  return SPORT_ORDER.filter((s) => present.has(s));
}

/** Walking at about 4.8 km/h. */
const WALK_METERS_PER_MINUTE = 80;

export function walkMinutes(meters: number): number {
  return Math.max(1, Math.ceil(meters / WALK_METERS_PER_MINUTE));
}

/**
 * "350 m away · 5 min walk · 2 tables" ("tables (number unknown)" when the
 * source doesn't say). Unnamed spots (most of OSM) start with their district so
 * two "Table tennis" sheets can be told apart.
 */
export function spotDetails(court: Court, from: Point | null): string {
  const parts: string[] = [];
  if (!court.name) parts.push(districtOfCourt(court).short);
  if (from) {
    const meters = distanceMeters(from.lat, from.lon, court.lat, court.lon);
    if (meters <= CHECK_IN_RADIUS_M) parts.push(t('map.youreHere'));
    else parts.push(formatDistance(meters), t('map.walk', { count: walkMinutes(meters) }));
  }
  parts.push(amountLabel(court));
  if (court.lit) parts.push(t('court.floodlit'));
  return parts.join(' · ');
}

/** "4 here now" */
export function hereNowLabel(people: number): string {
  return t('map.hereNow', { count: people });
}

/** "13 people playing now" */
export function playingNowLabel(people: number): string {
  return t('map.playingNow', { count: people });
}

/** Spoken name of a map pin, as in the design: "Westpark tables, 4 playing, held by Sendling". */
export function spotPinLabel(court: Court, live: number, heldBy: string | undefined): string {
  const playing = t('map.pinPlaying', { count: live });
  const held = heldBy ? t('map.pinHeldBy', { district: heldBy }) : '';
  return `${spotName(court)}, ${playing}${held}`;
}

/** "2 people at Flaucher hoop"; unnamed spots by district: "2 people in Isarvorstadt". */
export function peopleAtSpotLabel(court: Court, people: number): string {
  return court.name
    ? t('map.peopleAt', { count: people, place: court.name })
    : t('map.peopleIn', { count: people, place: districtOfCourt(court).short });
}

export type LiveSpot = { court: Court; live: number; meters: number };

/**
 * "Where people are playing now" (the map's "N playing now" list): every spot
 * in `courts` with people there, busiest first, then nearest to `from`. Pass
 * the spots the map shows, so the list and its count follow the filters.
 */
export function liveSpots(courts: Court[], liveCounts: Map<string, number>, from: Point): LiveSpot[] {
  const out: LiveSpot[] = [];
  for (const court of courts) {
    const live = liveCounts.get(court.id) ?? 0;
    if (live > 0) out.push({ court, live, meters: distanceMeters(from.lat, from.lon, court.lat, court.lon) });
  }
  return out.sort((a, b) => b.live - a.live || a.meters - b.meters);
}

/** Everyone at these spots right now. */
export function peopleAt(spots: LiveSpot[]): number {
  let sum = 0;
  for (const s of spots) sum += s.live;
  return sum;
}

/** "While you wait": the nearest other spot where people are playing. */
export function nearestLiveSpot(courts: Court[], liveCounts: Map<string, number>, from: Point, excludeId: string): LiveSpot | undefined {
  let best: LiveSpot | undefined;
  for (const court of courts) {
    const live = liveCounts.get(court.id) ?? 0;
    if (live === 0 || court.id === excludeId) continue;
    const meters = distanceMeters(from.lat, from.lon, court.lat, court.lon);
    if (!best || meters < best.meters) best = { court, live, meters };
  }
  return best;
}

export type Platform = 'ios' | 'android' | 'web';

/**
 * Walking directions in the platform's maps app. Apple Maps on iOS; the
 * Google Maps universal link on Android (opens the app when installed);
 * OpenStreetMap on web, the source of the court data.
 */
export function directionsUrl(court: Point, platform: Platform): string {
  const to = `${court.lat},${court.lon}`;
  if (platform === 'ios') return `maps://?daddr=${to}&dirflg=w`;
  if (platform === 'android') return `https://www.google.com/maps/dir/?api=1&destination=${to}&travelmode=walking`;
  return `https://www.openstreetmap.org/directions?engine=fossgis_osrm_foot&route=%3B${court.lat}%2C${court.lon}`;
}
