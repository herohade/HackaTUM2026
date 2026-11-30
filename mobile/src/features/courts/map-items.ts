/**
 * What the map draws and how courts are grouped: the cluster index
 * (supercluster) and the marker list for a view. Pure, no map library —
 * shared by the native map (components/court-map-native.tsx) and the web map
 * (components/court-map.web.tsx).
 */
import Supercluster from 'supercluster';

import { topSport, type SportCounts } from '@/features/courts/clusters';
import type { Court, Sport } from '@/features/courts/osm';
import type { DistrictId } from '@/features/districts/districts';
import type { Hold } from '@/features/districts/held-by';

/** Safety cap; clustering keeps the real number far below it. Design pins come first, so it never drops them. */
export const MAX_MARKERS = 200;
/** Web-map zoom levels (+1 = twice as close). Above this, every court is shown on its own. */
export const CLUSTER_MAX_ZOOM = 15;
/** From this zoom on, quiet dots become the design's white "0" pins. */
export const PINS_FROM_ZOOM = 16;
/** Courts closer than this many screen points are clustered. */
export const CLUSTER_RADIUS = 48;
/** Load markers a little beyond the screen edge, so a short pan shows no gaps. */
export const PAD = 0.6;

export type MapItem =
  /** A quiet court or one of your communities, as a pre-rendered image. */
  | { kind: 'court'; key: string; court: Court; joined: boolean }
  /** The design's pin: people there, a district holding it, or selected. */
  | { kind: 'spot'; key: string; court: Court; live: number; district: DistrictId | undefined; selected: boolean }
  | { kind: 'group'; key: string; id: number; lat: number; lon: number; count: number; sport: Sport };

/** Web-map zoom for a longitude span (256 pt tiles), which is what supercluster works in. */
export const zoomForDelta = (delta: number, width: number) => Math.log2((360 * (width / 256)) / Math.max(delta, 1e-9));
/** And back: the longitude span that shows `zoom` at this screen width. */
export const deltaFor = (zoom: number, width: number) => (360 * (width / 256)) / 2 ** zoom;
export const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
/** Grow a [w, s, e, n] bounds by `pad` of its span on every side. */
export const padBounds = (b: [number, number, number, number], pad: number): [number, number, number, number] => [
  b[0] - (b[2] - b[0]) * pad,
  b[1] - (b[3] - b[1]) * pad,
  b[2] + (b[2] - b[0]) * pad,
  b[3] + (b[3] - b[1]) * pad,
];

export type ClusterIndex = Supercluster<{ id: string; sport: Sport }, SportCounts>;

/**
 * Spots with people, a holding district or your membership always stand alone; everything
 * else goes into the cluster index. The selected spot stays in the index (so selecting
 * doesn't rebuild it) and is drawn on top as its own pin.
 */
export function buildClusterIndex(
  courts: Court[],
  liveCounts: Map<string, number>,
  joined: Set<string>,
  holders: Map<string, Hold>,
): ClusterIndex {
  const sc = new Supercluster<{ id: string; sport: Sport }, SportCounts>({
    radius: CLUSTER_RADIUS,
    extent: 256,
    maxZoom: CLUSTER_MAX_ZOOM,
    map: (p) => ({ [p.sport]: 1 }),
    reduce: (acc, p) => {
      for (const [sport, n] of Object.entries(p) as [Sport, number][]) acc[sport] = (acc[sport] ?? 0) + n;
    },
  });
  sc.load(
    courts
      .filter((c) => !liveCounts.get(c.id) && !joined.has(c.id) && !holders.has(c.id))
      .map((c) => ({
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: [c.lon, c.lat] },
        properties: { id: c.id, sport: c.sport },
      })),
  );
  return sc;
}

/** The markers for a view: `bounds` is the padded [w, s, e, n] to load, `zoom` the web-map zoom. */
export function computeItems(opts: {
  courts: Court[];
  index: ClusterIndex;
  bounds: [number, number, number, number];
  zoom: number;
  liveCounts: Map<string, number>;
  holders: Map<string, Hold>;
  joined: Set<string>;
  selectedId: string | undefined;
}): MapItem[] {
  const { courts, index, bounds, zoom, liveCounts, holders, joined, selectedId } = opts;
  const byId = new Map(courts.map((c) => [c.id, c]));
  const out: MapItem[] = [];
  // Design pins and joined courts first, so the cap never drops them.
  for (const c of courts) {
    const selected = c.id === selectedId;
    // The selected spot is drawn even off-screen, so it's there when the map flies to it.
    if (!selected && (c.lon < bounds[0] || c.lon > bounds[2] || c.lat < bounds[1] || c.lat > bounds[3])) continue;
    const live = liveCounts.get(c.id) ?? 0;
    const district = holders.get(c.id)?.district;
    if (live > 0 || district !== undefined || selected) {
      out.push({ kind: 'spot', key: `s:${c.id}:${live}:${district ?? '-'}:${selected ? 'on' : 'off'}`, court: c, live, district, selected });
    } else if (joined.has(c.id)) {
      out.push({ kind: 'court', key: `c:${c.id}`, court: c, joined: true });
    }
  }
  for (const f of index.getClusters(bounds, Math.floor(zoom))) {
    const [lon, lat] = f.geometry.coordinates;
    const p = f.properties;
    if ('cluster' in p && p.cluster) {
      out.push({ kind: 'group', key: `k:${p.cluster_id}`, id: p.cluster_id, lat, lon, count: p.point_count, sport: topSport(p) });
    } else {
      const court = byId.get((p as { id: string }).id);
      if (court && court.id !== selectedId) out.push({ kind: 'court', key: `c:${court.id}`, court, joined: false });
    }
  }
  return out.slice(0, MAX_MARKERS);
}
