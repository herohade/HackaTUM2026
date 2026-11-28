/**
 * Helpers for map clusters (supercluster). No runtime imports, so they can be
 * tested with plain Node against real supercluster output.
 */
import type { Sport } from '@/features/courts/osm';

/** Keep in sync with SPORTS in sports.ts (checked by the test in scripts/check-clusters.mjs). */
const SPORT_KEYS: Sport[] = ['table_tennis', 'basketball', 'soccer', 'beachvolleyball', 'volleyball', 'tennis', 'skateboard', 'boules'];

/** Per cluster: how many courts of each sport. */
export type SportCounts = Partial<Record<Sport, number>>;

/**
 * The most common sport in a cluster. Only sport keys count: supercluster
 * puts its own fields (cluster_id, point_count, …) into the same object.
 */
export function topSport(props: SportCounts): Sport {
  let best: Sport = SPORT_KEYS[0];
  let n = -1;
  for (const sport of SPORT_KEYS) {
    const c = props[sport] ?? 0;
    if (c > n) [best, n] = [sport, c];
  }
  return best;
}

/** Bubble labels, in the order of the generated GROUP images (see scripts/make-map-dots.mjs). */
export const GROUP_LABELS = ['2', '3', '4', '5', '6', '7', '8', '9', '10+', '25+', '50+', '100+', '250+'] as const;

/** Which bubble a cluster gets: exact up to 9, then 10+, 25+, 50+, 100+, 250+. */
export function groupIndex(count: number): number {
  if (count < 10) return Math.max(2, Math.floor(count)) - 2;
  if (count >= 250) return 12;
  if (count >= 100) return 11;
  if (count >= 50) return 10;
  if (count >= 25) return 9;
  return 8;
}

/**
 * The web-map zoom (256 pt tiles) and centre that fit all `points` ([lon, lat])
 * on a map of width × height points, leaving `margin` (share of each side) free.
 * Used to open a tapped cluster: its courts fill the screen, so a big cluster
 * opens into its smaller clusters and a small one zooms in close.
 */
export function fitZoom(points: [number, number][], width: number, height: number, margin = 0.15) {
  let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
  for (const [lon, lat] of points) {
    minLon = Math.min(minLon, lon);
    maxLon = Math.max(maxLon, lon);
    minLat = Math.min(minLat, lat);
    maxLat = Math.max(maxLat, lat);
  }
  const lat = (minLat + maxLat) / 2;
  const lon = (minLon + maxLon) / 2;
  const usableW = width * (1 - 2 * margin);
  const usableH = height * (1 - 2 * margin);
  // In web-mercator, a degree of latitude is 1/cos(lat) times as tall as a degree of longitude is wide.
  const lonSpan = Math.max(maxLon - minLon, 1e-6);
  const latSpanAsLon = Math.max(maxLat - minLat, 1e-6) / Math.cos((lat * Math.PI) / 180);
  const zoom = Math.min(Math.log2((360 * (usableW / 256)) / lonSpan), Math.log2((360 * (usableH / 256)) / latSpanAsLon));
  return { zoom, lat, lon };
}
