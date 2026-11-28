import { Link } from 'expo-router';
import { Pressable, ScrollView } from 'react-native';

import { MatchCard } from '@/components/match-card';
import { Empty, Section } from '@/components/ui';
import { isPlaying, isUpcoming, useCommunity, useNow } from '@/features/community/store';
import { courtTitle } from '@/features/courts/format';
import { useCourts } from '@/features/courts/use-courts';
import { space } from '@/theme/tokens';

export default function MatchesScreen() {
  const { matches } = useCommunity();
  const now = useNow();
  const { data: courts = [] } = useCourts();
  const courtName = (id: string) => {
    const c = courts.find((x) => x.id === id);
    return c ? courtTitle(c) : undefined;
  };

  const upcoming = matches.filter((m) => isUpcoming(m, now)).sort((a, b) => a.startsAt - b.startsAt);
  const mine = upcoming.filter(isPlaying);
  const open = upcoming.filter((m) => !isPlaying(m));

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: space.lg, gap: space.xxl }}
    >
      <Section title="You're playing">
        {mine.length === 0 ? (
          <Empty text="Join a match below, or open a court on the map and start one." />
        ) : (
          mine.map((m) => <MatchRow key={m.id} courtId={m.courtId}><MatchCard match={m} courtName={courtName(m.courtId)} /></MatchRow>)
        )}
      </Section>
      <Section title="Open matches">
        {open.length === 0 ? (
          <Empty text="No open matches yet. Start one from any court." />
        ) : (
          open.map((m) => <MatchRow key={m.id} courtId={m.courtId}><MatchCard match={m} courtName={courtName(m.courtId)} /></MatchRow>)
        )}
      </Section>
    </ScrollView>
  );
}

function MatchRow({ courtId, children }: { courtId: string; children: React.ReactNode }) {
  return (
    <Link href={{ pathname: '/court/[id]', params: { id: courtId } }} asChild>
      <Pressable>{children}</Pressable>
    </Link>
  );
}
