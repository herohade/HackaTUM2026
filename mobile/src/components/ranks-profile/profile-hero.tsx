import { Pressable, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Card } from '@/components/card';
import { tap } from '@/components/tap';
import { useT } from '@/features/i18n';
import type { ProfileStats } from '@/features/profile/ranks-stats';
import { ME_ID } from '@/features/profile/store';
import { colors, fonts, radius, space, touch, type } from '@/theme/tokens';

type Props = {
  name: string;
  /** "Regular at Westpark tables". */
  subtitle: string;
  stats: ProfileStats;
  /** "Edit" when signed in, "Sign in" while just looking. */
  actionLabel: string;
  actionHint: string;
  onAction: () => void;
};

/** The purple card: your initial, name, home spot, and games / spots / buddies. */
export function ProfileHero({ name, subtitle, stats, actionLabel, actionHint, onAction }: Props) {
  const t = useT();
  return (
    <Card tone="primary" style={{ borderRadius: radius.panel, paddingHorizontal: space.roomy, gap: space.cozy }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.cozy }}>
        <Avatar name={name} id={ME_ID} size={64} ring />
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={[type.heading, { color: colors.inverse }]} numberOfLines={1}>
            {name}
          </Text>
          <Text style={[type.chip, { fontFamily: fonts.bodyBold, color: colors.onNightMuted }]} numberOfLines={2}>
            {subtitle}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityHint={actionHint}
          onPress={() => {
            tap();
            onAction();
          }}
          style={({ pressed }) => ({
            height: touch,
            paddingHorizontal: space.lg,
            borderRadius: radius.sm,
            borderCurve: 'continuous',
            backgroundColor: colors.card,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Text style={[type.chip, { color: colors.text }]}>{actionLabel}</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Stat value={stats.games} label={t('profile.statGames', { count: stats.games })} />
        <Stat value={stats.spots} label={t('profile.statSpots', { count: stats.spots })} />
        <Stat value={stats.buddies} label={t('profile.statBuddies', { count: stats.buddies })} />
      </View>
    </Card>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View
      accessible
      accessibilityLabel={`${value} ${label}`}
      style={{
        flex: 1,
        minWidth: 0,
        borderRadius: radius.sm,
        borderCurve: 'continuous',
        backgroundColor: colors.primaryDeep,
        paddingVertical: space.sm,
        alignItems: 'center',
      }}
    >
      <Text style={[type.stat, { color: colors.inverse, fontVariant: ['tabular-nums'] }]}>{value}</Text>
      <Text style={[type.tab, { color: colors.onNightMuted }]}>{label}</Text>
    </View>
  );
}
