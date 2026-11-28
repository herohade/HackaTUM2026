/**
 * Scheduled matches (no design screen; restyled in the Come Play look). All
 * upcoming matches: the ones you're in, then open ones. Reached from Home.
 */
import { router } from 'expo-router';

import { MatchCard } from '@/components/match-card';
import { OsmCredit } from '@/components/match-result-dispute/osm-credit';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { Empty, Section } from '@/components/ui';
import { isPlaying, isUpcoming, useCommunity, useNow } from '@/features/community/store';
import type { Match } from '@/features/community/types';
import { spotName } from '@/features/courts/format';
import { useCourts } from '@/features/courts/use-courts';
import { space } from '@/theme/tokens';

export default function MatchesScreen() {
  const { matches } = useCommunity();
  const now = useNow();
  const upcoming = matches.filter((m) => isUpcoming(m, now)).sort((a, b) => a.startsAt - b.startsAt);
  const mine = upcoming.filter(isPlaying);
  const open = upcoming.filter((m) => !isPlaying(m));

  return (
    <Screen scroll contentStyle={{ gap: space.xl }}>
      <ScreenHeader title="Matches" subtitle="Planned games at the spots" backLabel="Back to home" />
      <Section title="You're playing">
        {mine.length === 0 ? <Empty text="Join a match below, or open a court on the map and start one." /> : <MatchList matches={mine} />}
      </Section>
      <Section title="Open matches">
        {open.length === 0 ? <Empty text="No open matches yet. Start one from any court." /> : <MatchList matches={open} />}
      </Section>
      <OsmCredit />
    </Screen>
  );
}

function MatchList({ matches }: { matches: Match[] }) {
  const { data: courts = [] } = useCourts();
  const nameOf = (id: string) => {
    const court = courts.find((c) => c.id === id);
    return court ? spotName(court) : undefined;
  };
  return matches.map((m) => (
    <MatchCard
      key={m.id}
      match={m}
      courtName={nameOf(m.courtId)}
      onOpenCourt={() => router.push({ pathname: '/court/[id]', params: { id: m.courtId } })}
    />
  ));
}
