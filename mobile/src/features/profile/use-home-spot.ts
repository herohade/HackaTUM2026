/**
 * Your home spot, for Home, Ranks and Profile. The rule is `homeSpotId` in
 * profile.ts: the spot you picked, else your first verified check-in, else
 * the first community you joined.
 */
import { useMemo } from 'react';

import { useCommunity } from '@/features/community/store';
import type { Court } from '@/features/courts/osm';
import { useCourt } from '@/features/courts/use-courts';
import { homeSpotId } from '@/features/profile/profile';
import { ME_ID, useProfile } from '@/features/profile/store';

export function useHomeSpotId(): string | undefined {
  const profile = useProfile();
  const { checkIns, members } = useCommunity();
  return useMemo(
    () =>
      homeSpotId(
        profile,
        checkIns.filter((c) => c.user.id === ME_ID),
        members.filter((m) => m.userId === ME_ID),
      ),
    [profile, checkIns, members],
  );
}

/** The home spot's court; undefined when there's none yet, or its court has left the map data. */
export function useHomeSpot(): Court | undefined {
  return useCourt(useHomeSpotId());
}
