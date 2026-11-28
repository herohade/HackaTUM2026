import { Text } from 'react-native';

import { MAP_CREDIT } from '@/features/courts/osm';
import { colors, type } from '@/theme/tokens';

/**
 * Court names come from OpenStreetMap and the City of Munich, so every screen
 * that shows one credits both (licence terms in features/courts/osm.ts).
 */
export function OsmCredit({ tone = 'light' }: { tone?: 'light' | 'night' }) {
  return (
    <Text style={[type.caption, { color: tone === 'night' ? colors.onNightMuted : colors.muted, textAlign: 'center' }]}>
      Court data {MAP_CREDIT}
    </Text>
  );
}
