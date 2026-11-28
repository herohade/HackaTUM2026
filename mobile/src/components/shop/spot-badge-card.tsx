import { useMemo } from 'react';
import { Text, View } from 'react-native';

import { OsmCredit } from '@/components/match-result-dispute/osm-credit';
import { useNow } from '@/features/community/store';
import { spotName } from '@/features/courts/format';
import { initialOf } from '@/features/profile/profile';
import { useHomeSpot } from '@/features/profile/use-home-spot';
import { spotGoal, type SpotGoal } from '@/features/spot/goal';
import { usePointsRecords } from '@/features/spot/records';
import { useSpotBadges } from '@/features/spot/store';
import { chunky, colors, radius, space, type } from '@/theme/tokens';

const BADGE = 46;

type BadgeStatus = 'wearing' | 'earned' | 'locked';

const STATUS_LABEL: Record<Exclude<BadgeStatus, 'locked'>, string> = { wearing: 'Wearing', earned: 'Earned' };

/**
 * "Westpark badge: not for sale". Your home spot's badge is earned together,
 * never bought (README "Community rewards, nothing gatekept"): its weekly goal
 * in community points, the same numbers the spot page shows (features/spot/goal.ts).
 */
export function SpotBadgeCard() {
  const home = useHomeSpot();
  const goal = useHomeGoal(home?.id);
  const status = useBadgeStatus(home?.id);
  const name = home ? spotName(home) : undefined;
  const title = name ? `${name} badge` : 'Home spot badge';
  const text = name && goal ? badgeText(status, goal) : 'Not for sale. Pick a home spot and unlock its badge together with its regulars.';
  const label = status === 'locked' ? undefined : STATUS_LABEL[status];

  return (
    <View style={{ gap: space.md }}>
      <View
        accessible
        accessibilityLabel={`${title}${label ? `, ${label.toLowerCase()}` : ''}. ${text}`}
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
        {label ? <Text style={[type.chip, { color: colors.mint }]}>{label}</Text> : null}
      </View>
      {/* The title names the home spot from court data. */}
      {name ? <OsmCredit /> : null}
    </View>
  );
}

function badgeText(status: BadgeStatus, goal: SpotGoal): string {
  const progress = `${goal.points} of ${goal.goal} points`;
  if (status === 'wearing') return `Not for sale. You're wearing it. This week: ${progress}.`;
  if (status === 'earned') return `Not for sale. Your spot earned it together. This week: ${progress}.`;
  return `Not for sale. Your spot unlocks it together: ${progress} this week.`;
}

/** This week's goal at the home spot; undefined without one. */
function useHomeGoal(courtId: string | undefined): SpotGoal | undefined {
  const records = usePointsRecords();
  const now = useNow(60000);
  return useMemo(() => (courtId ? spotGoal(records, courtId, now) : undefined), [records, courtId, now]);
}

/** Earned in any week counts: the badge stays yours once your spot reached a goal. */
function useBadgeStatus(courtId: string | undefined): BadgeStatus {
  const { badges, worn } = useSpotBadges();
  if (courtId === undefined) return 'locked';
  if (worn === courtId) return 'wearing';
  return badges.some((b) => b.courtId === courtId) ? 'earned' : 'locked';
}
