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
