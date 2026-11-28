/** Pre-rendered court dots (see scripts/make-map-dots.mjs). Static requires, as React Native needs them. */
import type { ImageRequireSource } from 'react-native';

import type { Sport } from '@/features/courts/osm';

export const DOT: Record<Sport, ImageRequireSource> = {
  table_tennis: require('@/assets/map/dot-table_tennis.png'),
  basketball: require('@/assets/map/dot-basketball.png'),
  soccer: require('@/assets/map/dot-soccer.png'),
  beachvolleyball: require('@/assets/map/dot-beachvolleyball.png'),
  volleyball: require('@/assets/map/dot-volleyball.png'),
  tennis: require('@/assets/map/dot-tennis.png'),
  skateboard: require('@/assets/map/dot-skateboard.png'),
  boules: require('@/assets/map/dot-boules.png'),
};

export const JOINED_DOT: Record<Sport, ImageRequireSource> = {
  table_tennis: require('@/assets/map/joined-table_tennis.png'),
  basketball: require('@/assets/map/joined-basketball.png'),
  soccer: require('@/assets/map/joined-soccer.png'),
  beachvolleyball: require('@/assets/map/joined-beachvolleyball.png'),
  volleyball: require('@/assets/map/joined-volleyball.png'),
  tennis: require('@/assets/map/joined-tennis.png'),
  skateboard: require('@/assets/map/joined-skateboard.png'),
  boules: require('@/assets/map/joined-boules.png'),
};
