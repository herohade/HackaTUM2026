// Community goal reached (design 21, GoalReached.dc.html): shown once when a spot reaches its weekly shared
// goal (the spot page opens it). The reward is cosmetic and shared: every regular gets the spot's badge.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { requireAccount } from '@/components/auth/require-account';
import { Button } from '@/components/button';
import { OsmCredit } from '@/components/match-result-dispute/osm-credit';
import { Animate, RISE_EASING, Spin } from '@/components/motion';
import { Pill } from '@/components/pill';
import { Screen } from '@/components/screen';
import { goBack } from '@/components/screen-header';
import { badgeName, SpotBadge } from '@/components/spot/spot-badge';
import { seasonAt } from '@/features/coins/season';
import { useNow } from '@/features/community/store';
import { spotName } from '@/features/courts/format';
import { useCourt } from '@/features/courts/use-courts';
import { berlinWeekStart } from '@/features/points/rules';
import { spotGoal, spotPlayersInWeek, type SpotGoal } from '@/features/spot/goal';
import { usePointsRecords } from '@/features/spot/records';
import { useSpotBadges, wearBadge } from '@/features/spot/store';
import { WEEK } from '@/features/time/week';
import { colors, radius, space, type } from '@/theme/tokens';

/** Confetti pieces: left (pt), size, round?, colour, fall duration and delay (ms), like the design. */
const CONFETTI = [
  { left: 40, w: 14, h: 14, round: false, color: colors.orange, duration: 3200, delay: 0 },
  { left: 110, w: 12, h: 12, round: true, color: colors.mint, duration: 3800, delay: 600 },
  { left: 180, w: 14, h: 8, round: false, color: colors.coral, duration: 3400, delay: 1200 },
  { left: 250, w: 12, h: 12, round: false, color: colors.inverse, duration: 4000, delay: 1800 },
  { left: 320, w: 14, h: 14, round: true, color: colors.orange, duration: 3800, delay: 600 },
  { left: 70, w: 10, h: 10, round: true, color: colors.lilac, duration: 3400, delay: 1200 },
  { left: 290, w: 14, h: 8, round: false, color: colors.mint, duration: 3200, delay: 0 },
  { left: 150, w: 12, h: 12, round: false, color: colors.orangeLight, duration: 4000, delay: 1800 },
] as const;

const BURST = 230;

/** Week of the season that Berlin week `week` falls in, counted from 1 (the weekly recap counts the same way). */
function weekOfSeason(week: number): number {
  const start = berlinWeekStart(week);
  return Math.max(1, Math.floor((start - seasonAt(start).startsAt) / WEEK) + 1);
}

export default function GoalReachedScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const court = useCourt(id);
  const records = usePointsRecords();
  const now = useNow();
  const { worn } = useSpotBadges();
  const [wearing, setWearing] = useState(false);
  const goal = useMemo(() => spotGoal(records, id, now), [records, id, now]);
  const players = useMemo(() => spotPlayersInWeek(records, id, goal.week), [records, id, goal.week]);
  const title = court ? spotName(court) : 'Your spot';
  const name = court ? badgeName(court) : 'Spot';
  const isWorn = wearing || worn === id;

  // The screen itself doesn't scroll: the celebration scrolls when the phone is short, while the buttons and
  // the credit stay put above the Android navigation bar (Screen pads the bottom safe-area inset).
  return (
    <Screen tone="night" contentStyle={{ gap: space.md }}>
      <Stack.Screen options={{ headerShown: false, contentStyle: { backgroundColor: colors.night } }} />

      {/* Falling confetti behind everything (still when reduced motion is on). */}
      <View aria-hidden pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 460, overflow: 'hidden' }}>
        {CONFETTI.map((c, i) => (
          <Animate
            key={i}
            loop
            duration={c.duration}
            delay={c.delay}
            easing="linear"
            keyframes={{
              '0%': { transform: [{ translateY: -80 }, { rotate: '0deg' }], opacity: 0 },
              '15%': { opacity: 1 },
              '100%': { transform: [{ translateY: 420 }, { rotate: '300deg' }], opacity: 0 },
            }}
            style={{ position: 'absolute', left: `${(c.left / 390) * 100}%`, top: 0, width: c.w, height: c.h, borderRadius: c.round ? c.w / 2 : 4, backgroundColor: c.color }}
          />
        ))}
      </View>

      <ScrollView
        style={{ flex: 1, alignSelf: 'stretch' }}
        contentContainerStyle={{ flexGrow: 1, alignItems: 'center', gap: space.lg }}
        showsVerticalScrollIndicator={false}
      >
        {/* Bold, not the Pill's extra-bold, and no flexShrink/centring on the label: on the A17 (Android, 450 dpi)
            both made Android size the label too narrow, so "week N" fell onto a hidden second line. */}
        <Pill
          label={`${title} · week ${weekOfSeason(goal.week)}`}
          tone="night"
          round
          style={{ minHeight: 36 }}
          labelStyle={{ fontFamily: type.caption.fontFamily }}
        />

        <View aria-hidden style={{ width: BURST, height: BURST, marginTop: space.sm }}>
          <Spin duration={18000} style={{ position: 'absolute', left: 0, top: 0 }}>
            <Svg width={BURST} height={BURST} viewBox="0 0 230 230">
              <Path
                fill={colors.nightRaised}
                d="M115 0l12 60h-24zM115 230l-12-60h24zM0 115l60-12v24zM230 115l-60 12v-24zM34 34l51 34-17 17zM196 196l-51-34 17-17zM196 34l-34 51-17-17zM34 196l34-51 17 17z"
              />
            </Svg>
          </Spin>
          <Animate
            loop={false}
            duration={800}
            easing={RISE_EASING}
            keyframes={{
              '0%': { transform: [{ scale: 0.3 }, { rotate: '-30deg' }], opacity: 0 },
              '70%': { transform: [{ scale: 1.1 }, { rotate: '6deg' }], opacity: 1 },
              '100%': { transform: [{ scale: 1 }, { rotate: '0deg' }], opacity: 1 },
            }}
            style={{ position: 'absolute', left: 35, top: 35 }}
          >
            <SpotBadge name={name} />
          </Animate>
        </View>

        <View style={{ gap: space.sm }}>
          <Text accessibilityRole="header" style={[type.headline, { color: colors.inverse, textAlign: 'center', fontSize: 32, lineHeight: 35 }]}>
            {goal.reached ? 'Your spot did it, together!' : 'Not there yet!'}
          </Text>
          <Text style={[type.body, { color: colors.onNightMuted, textAlign: 'center' }]}>
            {goal.reached
              ? `${goal.points} community points by ${players} ${players === 1 ? 'regular' : 'regulars'} this week. Every one of you gets the ${name} badge, whether you came once or ten times.`
              : `${goal.points} of ${goal.goal} community points this week. Reach the goal together and every regular gets the ${name} badge.`}
          </Text>
        </View>

        {goal.reached ? <NextWeekGoal goal={goal} /> : null}
      </ScrollView>

      <View style={{ alignSelf: 'stretch', gap: space.snug }}>
        {goal.reached ? (
          <Button
            label={isWorn ? 'See it in the shop' : 'Wear the badge'}
            variant="orange"
            size="lg"
            accessibilityHint={isWorn ? 'Opens the shop' : 'Makes this the badge you wear and opens the shop'}
            onPress={() => {
              if (!requireAccount()) return;
              wearBadge(id);
              setWearing(true);
              router.push('/shop');
            }}
          />
        ) : null}
        <Button label="Back to my spot" variant="ghostNight" onPress={goBack} />
        <OsmCredit tone="night" />
      </View>
    </Screen>
  );
}

/** Next week's goal: features/spot/goal.ts keeps it at least one step above this week's once reached. */
function NextWeekGoal({ goal }: { goal: SpotGoal }) {
  return (
    <View style={{ alignSelf: 'stretch', backgroundColor: colors.nightRaised, borderRadius: radius.xl, borderCurve: 'continuous', padding: space.lg, gap: space.sm }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: space.md }}>
        <Text style={[type.label, { color: colors.inverse }]}>Next week&apos;s goal</Text>
        <Text style={[type.stat, { color: colors.inverse, fontSize: 17 }]}>{goal.next} points</Text>
      </View>
      <Text style={[type.chip, { color: colors.onNightMuted, fontFamily: type.caption.fontFamily }]}>
        {goal.next - goal.goal} more than this week&apos;s {goal.goal}. Reach it together and every regular gets the badge again.
      </Text>
    </View>
  );
}
