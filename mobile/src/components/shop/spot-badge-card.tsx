import { useMemo } from 'react';
import { Text, View } from 'react-native';

import { useCommunity, useNow } from '@/features/community/store';
import { spotName } from '@/features/courts/format';
import { initialOf } from '@/features/profile/profile';
import { useHomeSpot } from '@/features/profile/use-home-spot';
import { startOfWeek } from '@/features/time/week';
import { chunky, colors, radius, space, type } from '@/theme/tokens';

const BADGE = 46;

/**
 * "Westpark badge: not for sale". Your home spot's badge is earned together,
 * never bought (README "Community rewards, nothing gatekept").
 *
 * TODO(spot-goal): show "42 of 60 visits" once the weekly spot goal exists
 * (features/spot, Group D). Until then: this week's verified visits.
 */
export function SpotBadgeCard() {
  const home = useHomeSpot();
  const visits = useVisitsThisWeek(home?.id);
  const name = home ? spotName(home) : undefined;
  const title = name ? `${name} badge` : 'Home spot badge';
  const text = name
    ? `Not for sale. Your spot unlocks it together with its weekly goal. ${visitsLabel(visits)} so far this week.`
    : 'Not for sale. Pick a home spot and unlock its badge together with its regulars.';

  return (
    <View
      accessible
      accessibilityLabel={`${title}. ${text}`}
      style={{
        borderRadius: radius.xl,
        borderCurve: 'continuous',
        backgroundColor: colors.primary,
        boxShadow: chunky(4, colors.primaryShadow),
        paddingVertical: space.md,
        paddingHorizontal: space.cozy,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
      }}
    >
      <View
        style={{
          width: BADGE,
          height: BADGE,
          borderRadius: BADGE / 2,
          borderWidth: 4,
          borderColor: colors.card,
          backgroundColor: colors.mint,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={[type.subhead, { fontSize: 18, color: colors.onTeal }]}>{initialOf(name ?? 'Spot')}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[type.label, { color: colors.inverse }]}>{title}</Text>
        <Text style={[type.caption, { color: colors.onNightMuted }]}>{text}</Text>
      </View>
    </View>
  );
}

function visitsLabel(n: number): string {
  return n === 1 ? '1 visit' : `${n} visits`;
}

/** Verified check-ins at the spot since Monday, everyone's. */
function useVisitsThisWeek(courtId: string | undefined): number {
  const { checkIns } = useCommunity();
  const weekStart = startOfWeek(useNow(60000));
  return useMemo(
    () => (courtId ? checkIns.filter((c) => c.courtId === courtId && c.verified && c.createdAt >= weekStart).length : 0),
    [checkIns, courtId, weekStart],
  );
}
