/**
 * Spot badges for the Shop and your avatar: which spots' badges you have and
 * which one you wear. Earned together, never bought (README "Community
 * rewards, nothing gatekept"); the badges and the worn one live in
 * features/spot/store.ts, set by the spot page and "Wear the badge".
 */
import { useMemo } from 'react';

import { badgeName } from '@/components/spot/spot-badge';
import { useNow } from '@/features/community/store';
import { spotName } from '@/features/courts/format';
import type { Court } from '@/features/courts/osm';
import { useCourts } from '@/features/courts/use-courts';
import { useT } from '@/features/i18n';
import { usePointsRecords } from '@/features/points/store';
import { useHomeSpotId } from '@/features/profile/use-home-spot';
import { spotGoal, type SpotGoal } from '@/features/spot/goal';
import { useSpotBadges, type SpotBadge } from '@/features/spot/store';

export type BadgeStatus = 'wearing' | 'earned' | 'locked';

export type SpotBadgeEntry = { courtId: string; status: BadgeStatus };

/** A badge as the Shop shows it: names from court data, this week's goal at its spot. */
export type ShownSpotBadge = SpotBadgeEntry & {
  /** "Westpark tables"; a court that left the map data is "Your spot". */
  spot: string;
  /** The badge's short name: "Westpark". */
  badge: string;
  home: boolean;
  goal: SpotGoal;
};

/**
 * Your home spot's badge first (locked until your spot earns it), then every
 * other spot you earned one at. The worn badge is always listed, even if its
 * earning was never recorded, so what's on your avatar is never missing here.
 * Pure.
 */
export function spotBadgeEntries(homeId: string | undefined, earned: readonly SpotBadge[], worn: string | undefined): SpotBadgeEntry[] {
  const earnedIds = new Set(earned.map((b) => b.courtId));
  const ids = new Set<string>();
  if (homeId !== undefined) ids.add(homeId);
  for (const b of earned) ids.add(b.courtId);
  if (worn !== undefined) ids.add(worn);
  const statusOf = (courtId: string): BadgeStatus => {
    if (courtId === worn) return 'wearing';
    return earnedIds.has(courtId) ? 'earned' : 'locked';
  };
  return [...ids].map((courtId) => ({ courtId, status: statusOf(courtId) }));
}

/** Every spot badge to show in the Shop, home spot first. */
export function useShownSpotBadges(): ShownSpotBadge[] {
  const t = useT();
  const homeId = useHomeSpotId();
  const { badges, worn } = useSpotBadges();
  const courtOf = useCourtLookup();
  const records = usePointsRecords();
  const now = useNow(60000);
  return useMemo(
    () =>
      spotBadgeEntries(homeId, badges, worn).map((entry) => {
        const court = courtOf(entry.courtId);
        return {
          ...entry,
          spot: court ? spotName(court) : t('shop.yourSpot'),
          badge: court ? badgeName(court) : t('shop.spot'),
          home: entry.courtId === homeId,
          goal: spotGoal(records, entry.courtId, now),
        };
      }),
    [homeId, badges, worn, courtOf, records, now, t],
  );
}

/** The spot badge you wear, by its short name ("Westpark"); undefined when you wear none. */
export function useWornSpotBadge(): { courtId: string; badge: string } | undefined {
  const t = useT();
  const { worn } = useSpotBadges();
  const courtOf = useCourtLookup();
  return useMemo(() => {
    if (worn === undefined) return undefined;
    const court = courtOf(worn);
    return { courtId: worn, badge: court ? badgeName(court) : t('shop.spot') };
  }, [worn, courtOf, t]);
}

function useCourtLookup(): (courtId: string) => Court | undefined {
  const { data } = useCourts();
  return useMemo(() => {
    const byId = new Map((data ?? []).map((c) => [c.id, c]));
    return (courtId: string) => byId.get(courtId);
  }, [data]);
}
