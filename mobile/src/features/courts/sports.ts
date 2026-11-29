// Type-only import: scripts/check-clusters.mjs and make-map-dots.mjs load this
// file with plain Node, which can't resolve the `@/` alias at runtime.
import type { Sport } from '@/features/courts/osm';

/** Names and units are translated: sportLabel() / sportUnits() in features/i18n. */
type SportMeta = {
  emoji: string;
  /** Pin + accent colour, taken from the real surface (table green, clay, sand…). */
  color: string;
};

export const SPORTS: Record<Sport, SportMeta> = {
  table_tennis: { emoji: '🏓', color: '#1F7A5A' },
  basketball: { emoji: '🏀', color: '#E06A1B' },
  soccer: { emoji: '⚽', color: '#3B8C3B' },
  beachvolleyball: { emoji: '🏐', color: '#C9962E' },
  volleyball: { emoji: '🏐', color: '#2E63C9' },
  tennis: { emoji: '🎾', color: '#B8502F' },
  skateboard: { emoji: '🛹', color: '#6E4BC4' },
  boules: { emoji: '⚪', color: '#7D6648' },
};

/** For route params such as the map's `?sport=` (Home's sport cards). SPORTS has every Sport as a key. */
export function isSport(value: string | undefined): value is Sport {
  return value !== undefined && Object.hasOwn(SPORTS, value);
}

/** Order of the filter chips: the sports people actually meet up for first. */
export const SPORT_ORDER: Sport[] = [
  'table_tennis',
  'basketball',
  'soccer',
  'beachvolleyball',
  'volleyball',
  'tennis',
  'skateboard',
  'boules',
];
