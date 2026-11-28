/**
 * OpenStreetMap → Court conversion.
 *
 * This file must stay free of runtime imports: `scripts/fetch-courts.mjs`
 * imports it directly with Node's TypeScript type-stripping to build the
 * bundled snapshot, so it can't use the `@/` alias or any Expo/RN module.
 */

/** Sports we show, matched against the OSM `sport=*` tag (which can be a `;` list). */
export const SUPPORTED_SPORTS = [
  'table_tennis',
  'basketball',
  'soccer',
  'beachvolleyball',
  'volleyball',
  'tennis',
  'skateboard',
  'boules',
] as const;

export type Sport = (typeof SUPPORTED_SPORTS)[number];

/** A court = one community. Neighbouring pitches of the same sport are merged into one. */
export type Court = {
  /** Stable id: `<sport>-<osmType>-<osmId>` of the group's first pitch. */
  id: string;
  sport: Sport;
  lat: number;
  lon: number;
  name?: string;
  /** How many OSM pitches were merged (e.g. 3 ping-pong tables). */
  count: number;
  lit?: boolean;
  surface?: string;
};

/** Munich city area (south, west, north, east). */
export const MUNICH_BBOX = [48.061, 11.36, 48.248, 11.723] as const;

/** Public Overpass instances, tried in order (the main one is often overloaded). */
export const OVERPASS_URLS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

export function buildOverpassQuery(bbox: readonly number[] = MUNICH_BBOX): string {
  const sports = SUPPORTED_SPORTS.join('|');
  return `[out:json][timeout:60];nwr["leisure"="pitch"]["sport"~"${sports}"](${bbox.join(',')});out center tags;`;
}

type OsmElement = {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

/** Pitches of the same sport closer than this are treated as one spot. */
const MERGE_RADIUS_M = 60;
const HIDDEN_ACCESS = new Set(['private', 'no']);

export function distanceMeters(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const R = 6371000;
  const toRad = Math.PI / 180;
  const dLat = (bLat - aLat) * toRad;
  const dLon = (bLon - aLon) * toRad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(aLat * toRad) * Math.cos(bLat * toRad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Turns a raw Overpass response into grouped, public courts. */
export function courtsFromOverpass(json: { elements?: OsmElement[] }): Court[] {
  const groups: Court[] = [];
  const bySport = new Map<Sport, Court[]>();

  for (const el of json.elements ?? []) {
    const tags = el.tags ?? {};
    if (HIDDEN_ACCESS.has(tags.access ?? '')) continue;
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (lat == null || lon == null) continue;

    const sports = (tags.sport ?? '')
      .split(';')
      .map((s) => s.trim())
      .filter((s): s is Sport => (SUPPORTED_SPORTS as readonly string[]).includes(s));

    for (const sport of sports) {
      const list = bySport.get(sport) ?? [];
      bySport.set(sport, list);
      const near = list.find((c) => distanceMeters(c.lat, c.lon, lat, lon) < MERGE_RADIUS_M);
      if (near) {
        // Running average keeps the pin in the middle of the group.
        near.lat = (near.lat * near.count + lat) / (near.count + 1);
        near.lon = (near.lon * near.count + lon) / (near.count + 1);
        near.count += 1;
        near.name ??= tags.name;
        if (tags.lit === 'yes') near.lit = true;
        near.surface ??= tags.surface;
      } else {
        const court: Court = {
          id: `${sport}-${el.type}-${el.id}`,
          sport,
          lat,
          lon,
          count: 1,
          ...(tags.name ? { name: tags.name } : {}),
          ...(tags.lit === 'yes' ? { lit: true } : {}),
          ...(tags.surface ? { surface: tags.surface } : {}),
        };
        list.push(court);
        groups.push(court);
      }
    }
  }

  for (const c of groups) {
    c.lat = Math.round(c.lat * 1e6) / 1e6;
    c.lon = Math.round(c.lon * 1e6) / 1e6;
  }
  return groups;
}
