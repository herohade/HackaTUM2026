import { Text } from 'react-native';

import { MAP_CREDIT } from '@/features/courts/osm';
import { useT } from '@/features/i18n';
import { colors, type } from '@/theme/tokens';

/**
 * Court names come from OpenStreetMap and the City of Munich, so every screen
 * that shows one credits both (licence terms in features/courts/osm.ts).
 */
export function OsmCredit({ tone = 'light' }: { tone?: 'light' | 'night' }) {
  const t = useT();
  return (
    <Text style={[type.caption, { color: tone === 'night' ? colors.onNightMuted : colors.muted, textAlign: 'center' }]}>
      {t('credits.courtData')} {MAP_CREDIT}
    </Text>
  );
}
