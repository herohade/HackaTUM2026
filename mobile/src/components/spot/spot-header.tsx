// The violet top of the Home spot community page (design 14, Spot.dc.html): back, who's playing now, the
// spot's name and district, and this week's shared goal.
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/icon-button';
import { LiveDot } from '@/components/live-dot';
import { Pill } from '@/components/pill';
import { ProgressBar } from '@/components/progress-bar';
import { goBack } from '@/components/screen-header';
import { useT } from '@/features/i18n';
import type { SpotGoal } from '@/features/spot/goal';
import { colors, radius, space, type } from '@/theme/tokens';

type Props = {
  title: string;
  /** The spot badge's short name ("Westpark"). */
  badge: string;
  /** "Your home spot · Sendling" */
  eyebrow: string;
  /** "3 tables, floodlit, 1.2 km away" (features/courts/format.ts `courtDetails`). */
  details: string;
  liveCount: number;
  goal: SpotGoal;
};

export function SpotHeader({ title, badge, eyebrow, details, liveCount, goal }: Props) {
  const t = useT();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        backgroundColor: colors.primary,
        borderBottomLeftRadius: radius.hero - 2,
        borderBottomRightRadius: radius.hero - 2,
        borderCurve: 'continuous',
        paddingTop: insets.top + space.frame,
        paddingHorizontal: space.gutter,
        paddingBottom: space.gutter,
        gap: space.cozy,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="back" accessibilityLabel={t('common.back')} onPress={goBack} variant="night" style={{ backgroundColor: colors.primaryDeep }} />
        {liveCount > 0 ? (
          <Pill
            label={t('homeSpot.playingNow', { count: liveCount })}
            tone="primaryDeep"
            round
            leading={<LiveDot />}
            style={{ minHeight: 36, paddingHorizontal: space.cozy }}
          />
        ) : null}
      </View>

      <View style={{ gap: space.xxs }}>
        <Text style={[type.eyebrow, { color: colors.onNightMuted }]}>{eyebrow}</Text>
        <Text accessibilityRole="header" style={[type.headline, { color: colors.inverse }]} numberOfLines={2}>
          {title}
        </Text>
        <Text style={[type.chip, { color: colors.onNightMuted }]}>{details}</Text>
      </View>

      <View style={{ backgroundColor: colors.primaryDeep, borderRadius: radius.lg, padding: space.md, paddingHorizontal: space.cozy, gap: space.sm }}>
        {/* Wraps instead of squeezing: on a narrow phone "145 of 160 points" drops under the label, which stays whole. */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: space.md, rowGap: space.xxs }}>
          <Text style={[type.label, { color: colors.inverse, flexShrink: 0 }]}>{t('spot.sharedGoal')}</Text>
          <Text style={[type.stat, { color: colors.inverse, fontSize: 18, flexShrink: 0 }]}>
            {t('shop.badgeProgress', { points: goal.points, goal: goal.goal })}
          </Text>
        </View>
        <ProgressBar
          value={goal.progress}
          accessibilityLabel={t('spot.goalProgress')}
          accessibilityValue={{ min: 0, max: goal.goal, now: Math.min(goal.points, goal.goal) }}
          height={14}
          fill={colors.orange}
          track={colors.night}
          growIn
        />
        <Text style={[type.caption, { color: colors.onNightMuted }]}>
          {goal.reached ? t('spot.goalReached', { badge }) : t('spot.goalOpen', { badge })}
        </Text>
      </View>
    </View>
  );
}
