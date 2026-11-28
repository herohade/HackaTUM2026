/** Pre-rendered map markers (see scripts/make-map-dots.mjs). Static requires, as React Native needs them. */
import type { ImageRequireSource } from 'react-native';

import type { Sport } from '@/features/courts/osm';

type SportImages = Record<Sport, ImageRequireSource>;

/** Zoomed out: small dots. */
export const DOT: SportImages = {
  table_tennis: require('@/assets/map/dot-table_tennis.png'),
  basketball: require('@/assets/map/dot-basketball.png'),
  soccer: require('@/assets/map/dot-soccer.png'),
  beachvolleyball: require('@/assets/map/dot-beachvolleyball.png'),
  volleyball: require('@/assets/map/dot-volleyball.png'),
  tennis: require('@/assets/map/dot-tennis.png'),
  skateboard: require('@/assets/map/dot-skateboard.png'),
  boules: require('@/assets/map/dot-boules.png'),
};

export const JOINED_DOT: SportImages = {
  table_tennis: require('@/assets/map/joined-table_tennis.png'),
  basketball: require('@/assets/map/joined-basketball.png'),
  soccer: require('@/assets/map/joined-soccer.png'),
  beachvolleyball: require('@/assets/map/joined-beachvolleyball.png'),
  volleyball: require('@/assets/map/joined-volleyball.png'),
  tennis: require('@/assets/map/joined-tennis.png'),
  skateboard: require('@/assets/map/joined-skateboard.png'),
  boules: require('@/assets/map/joined-boules.png'),
};

/** Zoomed in close: bigger pins, easier to tap. */
export const PIN: SportImages = {
  table_tennis: require('@/assets/map/pin-table_tennis.png'),
  basketball: require('@/assets/map/pin-basketball.png'),
  soccer: require('@/assets/map/pin-soccer.png'),
  beachvolleyball: require('@/assets/map/pin-beachvolleyball.png'),
  volleyball: require('@/assets/map/pin-volleyball.png'),
  tennis: require('@/assets/map/pin-tennis.png'),
  skateboard: require('@/assets/map/pin-skateboard.png'),
  boules: require('@/assets/map/pin-boules.png'),
};

export const JOINED_PIN: SportImages = {
  table_tennis: require('@/assets/map/joined-pin-table_tennis.png'),
  basketball: require('@/assets/map/joined-pin-basketball.png'),
  soccer: require('@/assets/map/joined-pin-soccer.png'),
  beachvolleyball: require('@/assets/map/joined-pin-beachvolleyball.png'),
  volleyball: require('@/assets/map/joined-pin-volleyball.png'),
  tennis: require('@/assets/map/joined-pin-tennis.png'),
  skateboard: require('@/assets/map/joined-pin-skateboard.png'),
  boules: require('@/assets/map/joined-pin-boules.png'),
};

const GROUP_EXACT: ImageRequireSource[] = [
  require('@/assets/map/group-2.png'),
  require('@/assets/map/group-3.png'),
  require('@/assets/map/group-4.png'),
  require('@/assets/map/group-5.png'),
  require('@/assets/map/group-6.png'),
  require('@/assets/map/group-7.png'),
  require('@/assets/map/group-8.png'),
  require('@/assets/map/group-9.png'),
];
const GROUP_ROUNDED: [number, ImageRequireSource][] = [
  [250, require('@/assets/map/group-250plus.png')],
  [100, require('@/assets/map/group-100plus.png')],
  [50, require('@/assets/map/group-50plus.png')],
  [25, require('@/assets/map/group-25plus.png')],
  [10, require('@/assets/map/group-10plus.png')],
];

/** Bubble for a group: exact up to 9, then 10+, 25+, 50+, 100+, 250+. */
export function groupImage(count: number): ImageRequireSource {
  if (count < 10) return GROUP_EXACT[Math.max(2, count) - 2];
  return GROUP_ROUNDED.find(([min]) => count >= min)![1];
}

/** The same steps as text, for accessibility labels. */
export const groupLabel = (count: number) =>
  count < 10 ? String(count) : `${GROUP_ROUNDED.find(([min]) => count >= min)![0]}+`;
