import { Text, View } from 'react-native';

import { ordinal } from '@/features/coins/ranks-board';
import { useT } from '@/features/i18n';
import type { ScopeView } from '@/features/points/ranks-view';
import { chunky, colors, radius, space, type } from '@/theme/tokens';

const PLACE_SIZE = 64;

/** The purple card on top of a scope: "Regulars at / Westpark tables / Who met the most different people", and your place. */
export function RankHead({ head }: { head: ScopeView['head'] }) {
  const t = useT();
  const spoken = [`${head.label} ${head.title}`, head.note, head.place ? t('ranks.yourPlace', { place: ordinal(head.place) }) : t('ranks.notOnBoard')];
  return (
    <View
      accessible
      accessibilityLabel={spoken.join('. ')}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        borderRadius: radius.xxl,
        borderCurve: 'continuous',
        backgroundColor: colors.primary,
        boxShadow: chunky(5, colors.primaryShadow),
        padding: space.lg,
      }}
    >
      <View style={{ flex: 1, gap: space.xxs }}>
        <Text style={[type.eyebrow, { color: colors.onNightMuted }]}>{head.label}</Text>
        <Text style={[type.heading, { color: colors.inverse }]} numberOfLines={2}>
          {head.title}
        </Text>
        <Text style={[type.caption, { color: colors.onNightMuted }]}>{head.note}</Text>
      </View>
      <View
        style={{
          minWidth: PLACE_SIZE,
          height: PLACE_SIZE,
          paddingHorizontal: space.sm,
          borderRadius: radius.lg,
          borderCurve: 'continuous',
          backgroundColor: colors.orange,
          boxShadow: chunky(4, colors.orangeShadow),
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={[type.tab, { color: colors.text }]}>{t('ranks.place')}</Text>
        <Text style={[type.headingLarge, { color: colors.text, fontVariant: ['tabular-nums'] }]}>{head.place ?? '–'}</Text>
      </View>
    </View>
  );
}
