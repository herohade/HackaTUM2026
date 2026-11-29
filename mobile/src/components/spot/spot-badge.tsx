// A spot's badge (design 21, GoalReached.dc.html): a teal disc with a thick white rim, the spot's initial
// and its short name. Cosmetic; every regular gets it when the spot reaches its weekly goal.
import { Text, View } from 'react-native';

import type { Court } from '@/features/courts/osm';
import { districtOfCourt } from '@/features/districts/districts';
import { useT } from '@/features/i18n';
import { chunky, colors, fonts, type } from '@/theme/tokens';

/**
 * The badge's short name: a named spot's first word ("Westpark tables" → "Westpark"); an unnamed one
 * ("Table tennis in Altstadt") goes by its district ("Altstadt").
 */
export function badgeName(court: Court): string {
  const first = court.name?.trim().split(/\s+/)[0];
  return first || districtOfCourt(court).short;
}

export function SpotBadge({ name, size = 160 }: { name: string; size?: number }) {
  const t = useT();
  return (
    <View
      accessible
      accessibilityLabel={t('shop.spotBadge', { spot: name })}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.mint,
        borderWidth: Math.round(size / 16),
        borderColor: colors.card,
        boxShadow: chunky(Math.round(size / 16), colors.mintShadow),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ fontFamily: fonts.headingBold, fontSize: Math.round(size * 0.4), lineHeight: Math.round(size * 0.44), color: colors.onTeal }}>
        {name.slice(0, 1).toUpperCase()}
      </Text>
      <Text style={[type.eyebrow, { color: colors.onTeal, letterSpacing: 1.2 }]} numberOfLines={1}>
        {name.slice(0, 12)}
      </Text>
    </View>
  );
}
