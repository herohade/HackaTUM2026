// Type-only import: scripts/check-clusters.mjs and make-map-dots.mjs load this
// file with plain Node, which can't resolve the `@/` alias at runtime.
import type { Sport } from '@/features/courts/osm';

type SportMeta = {
  label: string;
  /** What one OSM pitch of this sport is called, singular / plural. */
  unit: [string, string];
  emoji: string;
  /** Pin + accent colour, taken from the real surface (table green, clay, sand…). */
  color: string;
};

export const SPORTS: Record<Sport, SportMeta> = {
  table_tennis: { label: 'Table tennis', unit: ['table', 'tables'], emoji: '🏓', color: '#1F7A5A' },
  // "Streetball" as in the design and onboarding. The unit stays "courts", not the
  // design's "hoops": the count is OSM pitches, and a full court has two hoops.
  basketball: { label: 'Streetball', unit: ['court', 'courts'], emoji: '🏀', color: '#E06A1B' },
  soccer: { label: 'Football', unit: ['pitch', 'pitches'], emoji: '⚽', color: '#3B8C3B' },
  beachvolleyball: { label: 'Beach volleyball', unit: ['court', 'courts'], emoji: '🏐', color: '#C9962E' },
  volleyball: { label: 'Volleyball', unit: ['court', 'courts'], emoji: '🏐', color: '#2E63C9' },
  tennis: { label: 'Tennis', unit: ['court', 'courts'], emoji: '🎾', color: '#B8502F' },
  skateboard: { label: 'Skate', unit: ['spot', 'spots'], emoji: '🛹', color: '#6E4BC4' },
  boules: { label: 'Boules', unit: ['pitch', 'pitches'], emoji: '⚪', color: '#7D6648' },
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
