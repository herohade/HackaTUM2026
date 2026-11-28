/**
 * A spot's opening hours: what a host set (Host tools), else the community's
 * votes, else OpenStreetMap. One answer for the spot page, New match and
 * Host tools.
 */
import { useMemo } from 'react';

import { withHostAnswer, type Tally } from '@/features/community/facts';
import { useCommunity, useCourtFacts } from '@/features/community/store';
import type { Court } from '@/features/courts/osm';
import { useSpotRegulars } from '@/features/points/store';
import { hostsOf } from '@/features/spot/hosts';

export function useSpotHours(court: Court): Tally {
  const facts = useCourtFacts(court);
  const { votes } = useCommunity();
  const regulars = useSpotRegulars(court.id);
  return useMemo(() => {
    const hostIds = hostsOf(regulars).map((r) => r.userId);
    return withHostAnswer(facts.hours, votes, court.id, 'hours', hostIds);
  }, [facts.hours, votes, regulars, court.id]);
}
