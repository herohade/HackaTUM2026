/**
 * Hooks for the Profile screen: they read the stores and hand the data to the
 * pure functions in features/profile/ranks-stats.ts.
 */
import { useMemo } from 'react';

import { useCommunity } from '@/features/community/store';
import type { Court } from '@/features/courts/osm';
import { useCourts } from '@/features/courts/use-courts';
import { useMyGames } from '@/features/games/store';
import { homeSpotChoices, profileStats, type ProfileStats } from '@/features/profile/ranks-stats';
import { ME_ID } from '@/features/profile/store';

/** courtId → court, for naming spots. */
export function useCourtsById(): Map<string, Court> {
  const { data } = useCourts();
  return useMemo(() => new Map((data ?? []).map((c) => [c.id, c])), [data]);
}

export function useHomeSpotChoices(): string[] {
  const { checkIns, members } = useCommunity();
  return useMemo(() => homeSpotChoices(ME_ID, checkIns, members), [checkIns, members]);
}

export function useProfileStats(): ProfileStats {
  const { checkIns } = useCommunity();
  const games = useMyGames();
  return useMemo(() => profileStats(ME_ID, checkIns, games), [checkIns, games]);
}
