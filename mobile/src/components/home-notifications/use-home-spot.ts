import { useMemo } from 'react';

import { useCommunity } from '@/features/community/store';
import type { Court } from '@/features/courts/osm';
import { useCourt } from '@/features/courts/use-courts';
import { homeSpotId } from '@/features/profile/profile';
import { ME_ID, useProfile } from '@/features/profile/store';

/**
 * Your home spot's court (picked, else first verified check-in, else first
 * joined community; see `homeSpotId`). Undefined when there's none yet, or
 * when its court has left the map data.
 */
export function useHomeSpot(): Court | undefined {
  const profile = useProfile();
  const { checkIns, members } = useCommunity();
  const id = useMemo(
    () =>
      homeSpotId(
        profile,
        checkIns.filter((c) => c.user.id === ME_ID),
        members.filter((m) => m.userId === ME_ID),
      ),
    [profile, checkIns, members],
  );
  return useCourt(id);
}
