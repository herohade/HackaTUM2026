/**
 * The Ranks tab's data: reads the community-points standings
 * (features/points/store.ts), your home spot and district, and hands them to
 * the pure builders in features/points/ranks-view.ts.
 */
import { useMemo } from 'react';

import { useSpotNamer } from '@/components/wallet/use-wallet';
import { useSeason, useUsersById } from '@/features/coins/hooks';
import { useCourt } from '@/features/courts/use-courts';
import { districtById, districtOfCourt, type DistrictId } from '@/features/districts/districts';
import { cityScope, districtScope, spotScope, type RankScope, type ScopeView } from '@/features/points/ranks-view';
import { useCityDistricts, useDistrictSpots, useSpotRegulars } from '@/features/points/store';
import { isSignedIn } from '@/features/profile/profile';
import { ME_ID, useProfile } from '@/features/profile/store';
import { useHomeSpotId } from '@/features/profile/use-home-spot';

export type ScopeResult =
  /** `whenEmpty` is shown in place of the rows while nobody has points in this scope. */
  | { kind: 'ready'; view: ScopeView; whenEmpty: string }
  /** The scope needs something first: a home spot, a district. */
  | { kind: 'needs'; text: string };

/** Your district: the team you picked, else the district your home spot is in. */
export function useMyDistrict(): DistrictId | undefined {
  const profile = useProfile();
  const home = useCourt(useHomeSpotId());
  if (isSignedIn(profile)) return profile.district;
  return home ? districtOfCourt(home).id : undefined;
}

export function useRankScope(scope: RankScope): ScopeResult {
  const homeId = useHomeSpotId();
  const district = useMyDistrict();
  const regulars = useSpotRegulars(homeId);
  const spots = useDistrictSpots(district);
  const districts = useCityDistricts();
  const users = useUsersById();
  const spotNameOf = useSpotNamer();
  const season = useSeason();

  return useMemo((): ScopeResult => {
    if (scope === 'spot') {
      if (homeId === undefined) return { kind: 'needs', text: 'Check in at a spot or join one to make it your home spot. Its regulars show up here.' };
      const nameOf = (id: string) => users.get(id)?.name ?? 'Player';
      return {
        kind: 'ready',
        view: spotScope(regulars, spotNameOf(homeId), nameOf, ME_ID),
        whenEmpty: 'Nobody has a counted game here yet this season. Check in, find a buddy and confirm your result to start.',
      };
    }
    if (scope === 'district') {
      if (district === undefined) return { kind: 'needs', text: 'Sign in and pick your district to see how its spots are doing.' };
      return {
        kind: 'ready',
        view: districtScope(spots, districtById(district).short, spotNameOf, homeId),
        whenEmpty: 'No spot in your district has points yet this season. A counted game at your home spot puts it on the board.',
      };
    }
    return {
      kind: 'ready',
      view: cityScope(districts, (id: DistrictId) => districtById(id).short, district, season),
      whenEmpty: 'No district has points yet this season. Every counted game scores for the district of its spot.',
    };
  }, [scope, homeId, district, regulars, spots, districts, users, spotNameOf, season]);
}
