/**
 * Hooks for the Ranks and Profile screens: they read the stores and hand the
 * data to the pure functions in features/coins/ranks-board.ts and
 * features/profile/ranks-stats.ts.
 */
import { useMemo } from 'react';

import { useDistrictStandings, usePlayerStandings, useSpotStandings, useUsersById } from '@/features/coins/hooks';
import { buildBoard, type Board, type RankTab } from '@/features/coins/ranks-board';
import { useCommunity } from '@/features/community/store';
import { spotName } from '@/features/courts/format';
import type { Court } from '@/features/courts/osm';
import { useCourts } from '@/features/courts/use-courts';
import { districtById } from '@/features/districts/districts';
import { useMyGames } from '@/features/games/store';
import { isSignedIn } from '@/features/profile/profile';
import { homeSpotChoices, profileStats, type ProfileStats } from '@/features/profile/ranks-stats';
import { ME_ID, useProfile } from '@/features/profile/store';
import { useHomeSpotId } from '@/features/profile/use-home-spot';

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

/** The podium and rows of one Ranks tab, with your district, home spot or yourself marked. */
export function useRankBoard(tab: RankTab): Board {
  const districts = useDistrictStandings();
  const spots = useSpotStandings();
  const players = usePlayerStandings();
  const users = useUsersById();
  const courts = useCourtsById();
  const profile = useProfile();
  const homeId = useHomeSpotId();
  const myDistrict = isSignedIn(profile) ? profile.district : undefined;

  return useMemo(() => {
    if (tab === 'districts') return buildBoard(districts, (id) => districtById(id).short, myDistrict);
    if (tab === 'spots') return buildBoard(spots, (id) => spotLabel(courts.get(id)), homeId);
    return buildBoard(players, (id) => users.get(id)?.name ?? 'Player', ME_ID);
  }, [tab, districts, spots, players, users, courts, myDistrict, homeId]);
}

function spotLabel(court: Court | undefined): string {
  // The court list loads from a bundled snapshot, so a miss means the court left the OSM data.
  return court ? spotName(court) : 'Spot no longer on the map';
}
