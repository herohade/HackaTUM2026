/**
 * Court data: OpenStreetMap pitches plus extra points from other open sources
 * (today the City of Munich playground list), grouped into courts.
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

/**
 * Where a court's data comes from. `city`: only the city's playground list
 * knows it; the city says a playground has table tennis but not how many tables.
 */
export type CourtSource = 'osm' | 'city';

/** A court = one community. Neighbouring pitches of the same sport are merged into one. */
export type Court = {
  /** Stable id: `<sport>-<ref>` of the group's first point, e.g. `table_tennis-node-123`, `table_tennis-city-10183802`. */
  id: string;
  sport: Sport;
  lat: number;
  lon: number;
  name?: string;
  /**
   * Tables or pitches at this spot. When `countKnown` is false (a playground that
   * only says it has table tennis), count is how many such places were merged,
   * normally 1, so read it as "at least".
   */
  count: number;
  countKnown: boolean;
  /** `osm` when any merged point came from OpenStreetMap. */
  source: CourtSource;
  lit?: boolean;
  surface?: string;
  /** What OSM says about who may play. Unknown for most courts; people vote on it in the app. */
  access?: OsmAccess;
  /** At least one pitch lies inside school grounds. */
  school?: boolean;
  /** Raw OSM `opening_hours`, rarely set. */
  hours?: string;
  /** Photo linked in OSM: a Wikimedia Commons file ("File:…") … */
  commons?: string;
  /** … or a direct image URL. Rare (~15 of 2,400 Munich pitches). */
  image?: string;
};

type Photo = { commons?: string; image?: string };

/** One table, pitch or playground from one source, before grouping into courts. */
export type CourtPoint = {
  /** `<osmType>-<osmId>` or `city-<playground id>`. */
  ref: string;
  source: CourtSource;
  sport: Sport;
  lat: number;
  lon: number;
  /** Tables or pitches this point stands for; null when the source doesn't say. */
  tables: number | null;
  name?: string;
  lit?: boolean;
  surface?: string;
  access?: OsmAccess;
  school?: boolean;
  hours?: string;
} & Photo;

/**
 * Source notes the licences require wherever court data is shown. ODbL: credit
 * plus where the licence is. dl-de/by-2-0 §2–3: provider, licence with a reference
 * to its text, the dataset's URI, and that we changed the data.
 */
export const SOURCE_CREDITS: Record<CourtSource, string> = {
  osm: '© OpenStreetMap contributors, ODbL (openstreetmap.org/copyright)',
  city:
    'Playgrounds: Landeshauptstadt München, Baureferat, "Öffentliche Spielplätze München" ' +
    '(opendata.muenchen.de/dataset/oeffentliche-spielplaetze-muenchen), dl-de/by-2-0 (govdata.de/dl-de/by-2-0); ' +
    'filtered to table tennis and merged with OpenStreetMap',
};
/** Short form for the map corner; the full notes are on the court and profile screens. */
export const MAP_CREDIT = '© OpenStreetMap contributors (ODbL) · Landeshauptstadt München, dl-de/by-2-0, modified';

export type OsmAccess = 'public' | 'restricted';

const PUBLIC_ACCESS = new Set(['yes', 'permissive', 'public']);
const RESTRICTED_ACCESS = new Set(['customers', 'members', 'permit', 'limited', 'school', 'destination']);
const HIDDEN_ACCESS = new Set(['private', 'no']);

/** Munich city area (south, west, north, east). */
export const MUNICH_BBOX = [48.061, 11.36, 48.248, 11.723] as const;

/**
 * Public Overpass instances, tried in order. On 2026-11-28 maps.mail.ru answered
 * this query fastest and states no request limit. overpass-api.de asks regular
 * users (all of an app's users together) for under ~100 queries a day, so it is
 * only the fallback; a production app should serve a daily snapshot instead (README).
 */
export const OVERPASS_URLS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];

export function buildOverpassQuery(bbox: readonly number[] = MUNICH_BBOX): string {
  const sports = SUPPORTED_SPORTS.join('|');
  const b = bbox.join(',');
  // Set .p: the pitches with tags (ways with their bounding box). Then: ids only
  // (no tags) of those inside school grounds.
  return (
    `[out:json][timeout:90];(` +
    `nwr["leisure"="pitch"]["sport"~"${sports}"](${b});` +
    // ~5% of Munich's tables carry only sport=table_tennis. Skip shops, clubs,
    // pubs, halls and street lamps that carry the tag without being a table.
    `nwr["sport"~"table_tennis"][!"leisure"][!"amenity"][!"shop"][!"club"][!"building"][!"highway"](${b});` +
    `nwr["playground"~"^table_?tennis$"](${b});` +
    // Playgrounds that only say they have table tennis (number of tables unknown).
    `nwr["leisure"="playground"]["sport"~"table_tennis"](${b});` +
    `way["leisure"="playground"]["description"~"tischtennis",i](${b});` +
    `)->.p;.p out tags bb;` +
    `(way["amenity"="school"](${b});relation["amenity"="school"](${b}););map_to_area->.s;` +
    `nwr.p(area.s);out ids;`
  );
}

type Bounds = { minlat: number; minlon: number; maxlat: number; maxlon: number };

type OsmElement = {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  bounds?: Bounds;
  tags?: Record<string, string>;
};

export type OverpassResponse = { elements?: OsmElement[]; remark?: string };

/**
 * Why an Overpass answer must not be used, or null. It answers HTTP 200 with a
 * `remark` when a query hit its time or memory limit (the elements are then
 * incomplete), and a mirror rebuilding its database can answer with nothing.
 */
export function overpassFailure(json: OverpassResponse): string | null {
  if (json.remark) return json.remark;
  if (!(json.elements ?? []).some((e) => e.tags)) return 'the answer contains no pitches';
  return null;
}

/** Courts from an Overpass response plus points from other sources (same result in the app and the snapshot script). */
export function buildCourts(osm: OverpassResponse, extra: readonly CourtPoint[]): Court[] {
  const osmPoints = pointsFromOverpass(osm);
  return groupCourts([...osmPoints, ...withoutKnownPlaces(extra, osmPoints)]);
}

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

/** Public OSM pitches as points; outlines drawn around individually mapped tables are dropped. */
export function pointsFromOverpass(json: OverpassResponse): CourtPoint[] {
  const elements = json.elements ?? [];
  const inSchool = new Set(elements.filter((e) => !e.tags).map(refOf));
  const points: CourtPoint[] = [];
  const bounds = new Map<string, Bounds>();

  for (const el of elements) {
    const tags = el.tags;
    if (!tags || HIDDEN_ACCESS.has(tags.access ?? '')) continue;
    const position = positionOf(el);
    if (!position) continue;
    const ref = refOf(el);
    if (el.bounds) bounds.set(ref, el.bounds);
    for (const sport of sportsOf(tags)) {
      const access = accessOf(tags.access);
      points.push({
        ref,
        source: 'osm',
        sport,
        ...position,
        tables: sport === 'table_tennis' ? tableCount(tags) : 1,
        ...(tags.name ? { name: tags.name } : {}),
        ...(tags.lit === 'yes' ? { lit: true } : {}),
        ...(tags.surface ? { surface: tags.surface } : {}),
        ...(access ? { access } : {}),
        ...(tags.opening_hours ? { hours: tags.opening_hours } : {}),
        ...photoOf(tags),
        ...(inSchool.has(ref) ? { school: true } : {}),
      });
    }
  }
  return withoutOutlines(points, bounds);
}

/** Pitches of the same sport closer than this are treated as one spot. */
const MERGE_RADIUS_M = 60;
/**
 * A point from another source this close to an OSM point of the same sport is the
 * same place. The city's coordinate marks the playground's address, not the table:
 * city-to-OSM distances fall to the background rate only past ~80 m (measured
 * 2026-11-28), so 60 m left ~20 duplicate pins. Must stay >= MERGE_RADIUS_M so a
 * kept point can't fall into an OSM group.
 */
const SAME_PLACE_RADIUS_M = 100;

function withoutKnownPlaces(extra: readonly CourtPoint[], osm: readonly CourtPoint[]): CourtPoint[] {
  return extra.filter(
    (p) => !osm.some((o) => o.sport === p.sport && distanceMeters(o.lat, o.lon, p.lat, p.lon) < SAME_PLACE_RADIUS_M),
  );
}

type Group = { court: Court; members: number; knownTables: number; hasCount: boolean };

/** Groups points of the same sport within MERGE_RADIUS_M into courts, in input order (so ids are stable). */
export function groupCourts(points: readonly CourtPoint[]): Court[] {
  const groups: Group[] = [];
  const bySport = new Map<Sport, Group[]>();

  for (const p of points) {
    const list = bySport.get(p.sport) ?? [];
    bySport.set(p.sport, list);
    const near = list.find((g) => distanceMeters(g.court.lat, g.court.lon, p.lat, p.lon) < MERGE_RADIUS_M);
    if (near) {
      addToGroup(near, p);
    } else {
      const group = newGroup(p);
      list.push(group);
      groups.push(group);
    }
  }
  return groups.map(finishGroup);
}

function newGroup(p: CourtPoint): Group {
  return {
    court: {
      id: `${p.sport}-${p.ref}`,
      sport: p.sport,
      lat: p.lat,
      lon: p.lon,
      count: 0,
      countKnown: false,
      source: p.source,
      ...(p.name ? { name: p.name } : {}),
      ...(p.lit ? { lit: true } : {}),
      ...(p.surface ? { surface: p.surface } : {}),
      ...(p.access ? { access: p.access } : {}),
      ...(p.hours ? { hours: p.hours } : {}),
      ...photoFields(p),
      ...(p.school ? { school: true } : {}),
    },
    members: 1,
    knownTables: p.tables ?? 0,
    hasCount: p.tables !== null,
  };
}

function addToGroup(g: Group, p: CourtPoint) {
  const c = g.court;
  // Running average keeps the pin in the middle of the group.
  c.lat = (c.lat * g.members + p.lat) / (g.members + 1);
  c.lon = (c.lon * g.members + p.lon) / (g.members + 1);
  g.members += 1;
  if (p.tables !== null) {
    g.knownTables += p.tables;
    g.hasCount = true;
  }
  if (p.source === 'osm') c.source = 'osm';
  c.name ??= p.name;
  if (p.lit) c.lit = true;
  c.surface ??= p.surface;
  c.access ??= p.access;
  c.hours ??= p.hours;
  if (!c.commons && !c.image) Object.assign(c, photoFields(p));
  if (p.school) c.school = true;
}

function finishGroup(g: Group): Court {
  const c = g.court;
  // Points without a number (playgrounds) only add "at least one" when nothing else counts.
  c.count = g.hasCount ? g.knownTables : g.members;
  c.countKnown = g.hasCount;
  // School grounds are usually only open outside school hours.
  if (c.school && !c.access) c.access = 'restricted';
  c.lat = Math.round(c.lat * 1e6) / 1e6;
  c.lon = Math.round(c.lon * 1e6) / 1e6;
  return c;
}

/** Something inside an outline counts as "mapped inside it" only if this much smaller. */
const INNER_AREA_RATIO = 0.25;

/**
 * Drops a table-tennis outline (a pitch area or playground) that has much smaller
 * tables mapped inside it, so they aren't counted twice. Its facts (name, lit,
 * access…) move to the tables, where they would have merged before.
 *
 * Table tennis only: an area drawn around single tables is a documented OSM
 * pattern there, and the table count is what we show. For big pitches a bounding
 * box can't tell "inside" from "next to" (a tilted pitch's box covers its
 * neighbour's centre), which dropped real football and tennis pitches.
 */
function withoutOutlines(points: CourtPoint[], bounds: Map<string, Bounds>): CourtPoint[] {
  const areaOf = (p: CourtPoint) => {
    const b = bounds.get(p.ref);
    return b ? (b.maxlat - b.minlat) * (b.maxlon - b.minlon) : 0;
  };
  const tables = points.filter((p) => p.sport === 'table_tennis');
  const dropped: { outline: CourtPoint; box: Bounds }[] = [];
  for (const p of tables) {
    const box = bounds.get(p.ref);
    if (!box) continue;
    const limit = areaOf(p) * INNER_AREA_RATIO;
    if (tables.some((s) => s !== p && areaOf(s) < limit && isInside(s, box))) dropped.push({ outline: p, box });
  }
  const gone = new Set(dropped.map((d) => d.outline));
  const kept = points.filter((p) => !gone.has(p));
  for (const { outline, box } of dropped) {
    for (const k of kept) if (k.sport === outline.sport && isInside(k, box)) inheritFacts(k, outline);
  }
  return kept;
}

function isInside(p: CourtPoint, b: Bounds): boolean {
  return p.lat >= b.minlat && p.lat <= b.maxlat && p.lon >= b.minlon && p.lon <= b.maxlon;
}

function inheritFacts(to: CourtPoint, from: CourtPoint) {
  to.name ??= from.name;
  if (from.lit) to.lit = true;
  to.surface ??= from.surface;
  to.access ??= from.access;
  to.hours ??= from.hours;
  if (!to.commons && !to.image) Object.assign(to, photoFields(from));
  if (from.school) to.school = true;
}

function refOf(el: OsmElement): string {
  return `${el.type}-${el.id}`;
}

/** A node's position, or the centre of a way's / relation's bounding box (what Overpass calls its centre). */
function positionOf(el: OsmElement): { lat: number; lon: number } | null {
  if (el.lat != null && el.lon != null) return { lat: el.lat, lon: el.lon };
  if (el.bounds) {
    return { lat: (el.bounds.minlat + el.bounds.maxlat) / 2, lon: (el.bounds.minlon + el.bounds.maxlon) / 2 };
  }
  return null;
}

function sportsOf(tags: Record<string, string>): Sport[] {
  const sports = new Set(
    (tags.sport ?? '')
      .split(';')
      .map((s) => s.trim())
      .filter((s): s is Sport => (SUPPORTED_SPORTS as readonly string[]).includes(s)),
  );
  if (/^table_?tennis$/.test(tags.playground ?? '')) sports.add('table_tennis');
  if (tags.leisure === 'playground' && /tischtennis/i.test(tags.description ?? '')) sports.add('table_tennis');
  return [...sports];
}

/**
 * OSM documents `capacity` as the number of tables when several are mapped as one
 * object (default 1). A whole playground tagged with table tennis doesn't say: null.
 */
function tableCount(tags: Record<string, string>): number | null {
  if (tags.leisure === 'playground') return null;
  const n = Number(tags.capacity);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

/** A photo linked in OSM tags, as { commons } or { image }. Ignores Commons categories and non-images. */
function photoOf(tags: Record<string, string>): Photo {
  const commons = tags.wikimedia_commons?.trim();
  if (commons?.startsWith('File:')) return { commons };
  const image = tags.image?.trim();
  if (!image) return {};
  const fromUrl = /commons\.wikimedia\.org\/wiki\/(File:[^?#]+)/.exec(image);
  if (fromUrl) return { commons: decodeURIComponent(fromUrl[1]).replace(/_/g, ' ') };
  if (/^https:\/\/\S+\.(jpe?g|png|webp)(\?\S*)?$/i.test(image)) return { image };
  return {};
}

/** The one photo field a point carries, if any, so a court never gets both. */
function photoFields(p: Photo): Photo {
  if (p.commons) return { commons: p.commons };
  if (p.image) return { image: p.image };
  return {};
}

function accessOf(value: string | undefined): OsmAccess | undefined {
  if (!value) return undefined;
  if (PUBLIC_ACCESS.has(value)) return 'public';
  if (RESTRICTED_ACCESS.has(value)) return 'restricted';
  return undefined;
}
