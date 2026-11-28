// The court community sheet (no design screen; styled after the Map sheet and Home's home-spot card):
// photos (feature flag), who's here, check in, join, regulars, matches, votes, directions, data credits.
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { CourtPhotos } from '@/components/court-photos';
import { openDirections } from '@/components/directions';
import { Leaderboard } from '@/components/leaderboard';
import { MatchCard } from '@/components/match-card';
import { CourtCheckIn } from '@/components/ranks-profile/court-check-in';
import { CourtHeader } from '@/components/ranks-profile/court-header';
import { CustomHours } from '@/components/ranks-profile/custom-hours';
import { MAX_CONTENT_WIDTH } from '@/components/screen';
import { goBack } from '@/components/screen-header';
import { Section } from '@/components/ui';
import { VoteCard } from '@/components/vote-card';
import { ACCESS_OPTIONS, hoursLabel } from '@/features/community/facts';
import { useCourtCommunity, useCourtFacts, useLeaderboard, vote } from '@/features/community/store';
import { SOURCE_CREDITS, type Court } from '@/features/courts/osm';
import { useCourt } from '@/features/courts/use-courts';
import { colors, space, type } from '@/theme/tokens';

export default function CourtScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const court = useCourt(id);

  if (!court) {
    return (
      <View style={{ flex: 1, padding: space.xl, justifyContent: 'center', gap: space.lg }}>
        <Text style={[type.body, { color: colors.muted }]}>This court isn&apos;t in the map data any more.</Text>
        <Button label="Back to map" onPress={goBack} />
      </View>
    );
  }
  return <CourtDetail court={court} />;
}

function CourtDetail({ court }: { court: Court }) {
  const insets = useSafeAreaInsets();
  const { matches, isMember } = useCourtCommunity(court.id);
  const standings = useLeaderboard(court.id);
  const facts = useCourtFacts(court);

  return (
    <ScrollView
      contentContainerStyle={{
        width: '100%',
        maxWidth: MAX_CONTENT_WIDTH,
        alignSelf: 'center',
        paddingHorizontal: space.gutter,
        paddingTop: space.xl,
        paddingBottom: insets.bottom + space.xl,
        gap: space.xl,
      }}
    >
      {/* Photos: behind the courtPhotos feature flag (Developer settings); renders nothing when off. */}
      <CourtPhotos court={court} isMember={isMember} />
      <CourtHeader court={court} />
      <CourtCheckIn court={court} />

      <Section title="Regulars this month">
        <Leaderboard standings={standings} />
      </Section>

      <Section
        title="Matches"
        action={
          <Button
            label="New match"
            variant="outline"
            size="sm"
            icon="plus"
            onPress={() => router.push({ pathname: '/new-match', params: { courtId: court.id } })}
          />
        }
      >
        {matches.length === 0 ? (
          <Text style={[type.body, { color: colors.muted }]}>No matches planned here. Start one and people nearby can join.</Text>
        ) : (
          matches.map((m) => <MatchCard key={m.id} match={m} />)
        )}
      </Section>

      <Section title="Know this court?">
        <VoteCard
          title="Can anyone play here?"
          tally={facts.access}
          labelOf={(v) => ACCESS_OPTIONS.find((o) => o.value === v)?.label ?? v}
          hintOf={(v) => ACCESS_OPTIONS.find((o) => o.value === v)?.hint}
          onVote={(v) => vote(court.id, 'access', v)}
        />
        <VoteCard title="When is it open?" tally={facts.hours} labelOf={hoursLabel} onVote={(v) => vote(court.id, 'hours', v)}>
          <CustomHours onSubmit={(v) => vote(court.id, 'hours', v)} />
        </VoteCard>
      </Section>

      <View style={{ gap: space.md }}>
        {/* A missing maps app is logged by openDirections; not worth an error on this sheet. */}
        <Button label="Get directions" variant="card" icon="directions" onPress={() => openDirections(court)} />
        <Text selectable style={[type.caption, { color: colors.muted, textAlign: 'center' }]}>
          Court data: {SOURCE_CREDITS[court.source]}. Something wrong or missing? Fix it on openstreetmap.org.
        </Text>
      </View>
    </ScrollView>
  );
}
