// A court's community page (no design screen; styled after the Map sheet and Home's home-spot card), a full page.
// People first: who's here and checking in, joining, regulars, matches planned right here. Facts and voting
// are folded away under "Court info", with directions and the court-data credits.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { CourtPhotos } from '@/components/court-photos';
import { openDirections } from '@/components/directions';
import { Leaderboard } from '@/components/leaderboard';
import { MatchRow } from '@/components/match-row';
import { NewMatchForm } from '@/components/new-match-form';
import { CourtCheckIn } from '@/components/ranks-profile/court-check-in';
import { ACCESS_FACT, accessOf, CourtHeader } from '@/components/ranks-profile/court-header';
import { CustomHours } from '@/components/ranks-profile/custom-hours';
import { Screen } from '@/components/screen';
import { goBack, ScreenHeader } from '@/components/screen-header';
import { Empty, Section } from '@/components/ui';
import { VoteCard } from '@/components/vote-card';
import { TextLink } from '@/components/welcome-offline/text-link';
import type { Standing } from '@/features/community/leaderboard';
import { ACCESS_OPTIONS, hoursLabel, type Tally } from '@/features/community/facts';
import { useCourtCommunity, useCourtFacts, useLeaderboard, vote } from '@/features/community/store';
import type { Match } from '@/features/community/types';
import { SOURCE_CREDITS, type Court } from '@/features/courts/osm';
import { SPORTS } from '@/features/courts/sports';
import { useCourt } from '@/features/courts/use-courts';
import { useFlag } from '@/features/flags/flags';
import { colors, radius, space, type } from '@/theme/tokens';

/** Regulars shown before "Show all", and how many "Show all" opens. */
const TOP_REGULARS = 3;
const ALL_REGULARS = 50;
/** Upcoming matches shown before "Show all", and past ones under "Recent". */
const FIRST_MATCHES = 2;
const RECENT_MATCHES = 3;

export default function CourtScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const court = useCourt(id);

  if (!court) {
    return (
      <Screen contentStyle={{ gap: space.xl }}>
        <ScreenHeader backLabel="Back" />
        <Text style={[type.body, { color: colors.muted }]}>This court isn&apos;t in the map data any more.</Text>
        <Button label="Back to map" onPress={goBack} />
      </Screen>
    );
  }
  return <CourtDetail court={court} />;
}

function CourtDetail({ court }: { court: Court }) {
  const { matches, recent, isMember } = useCourtCommunity(court.id);
  const standings = useLeaderboard(court.id);
  const photosOn = useFlag('courtPhotos');

  return (
    <Screen scroll contentStyle={{ gap: space.xl }}>
      <ScreenHeader backLabel="Back" />
      {/* Photos behind the courtPhotos feature flag (Developer settings); a sport-coloured band when off. */}
      {photosOn ? <CourtPhotos court={court} isMember={isMember} /> : <SportBand court={court} />}
      <CourtHeader court={court} />
      <CourtCheckIn court={court} />
      <Regulars standings={standings} />
      <Matches court={court} matches={matches} recent={recent} />
      <CourtInfo court={court} />
    </Screen>
  );
}

function SportBand({ court }: { court: Court }) {
  const sport = SPORTS[court.sport];
  return (
    <View
      aria-hidden
      style={{
        height: 96,
        borderRadius: radius.xxl,
        borderCurve: 'continuous',
        backgroundColor: sport.color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ fontSize: 44 }}>{sport.emoji}</Text>
    </View>
  );
}

function Regulars({ standings }: { standings: Standing[] }) {
  const [showAll, setShowAll] = useState(false);
  const toggle =
    standings.length > TOP_REGULARS ? (
      <TextLink tone="light" label={showAll ? `Top ${TOP_REGULARS}` : 'Show all'} onPress={() => setShowAll((v) => !v)} />
    ) : null;
  return (
    <Section title="Regulars this month" action={toggle}>
      <Leaderboard standings={standings} limit={showAll ? ALL_REGULARS : TOP_REGULARS} />
    </Section>
  );
}

/** Upcoming matches with "New match" planned right here, then what was played recently. */
function Matches({ court, matches, recent }: { court: Court; matches: Match[]; recent: Match[] }) {
  const [planning, setPlanning] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? matches : matches.slice(0, FIRST_MATCHES);
  const newMatch = planning ? null : (
    <Button label="New match" variant="outline" size="sm" icon="plus" onPress={() => setPlanning(true)} />
  );

  return (
    <Section title="Matches" action={newMatch}>
      {planning ? <NewMatchForm court={court} onDone={() => setPlanning(false)} /> : null}
      {matches.length === 0 ? (
        <Empty text="Nothing planned yet. Start a match and people nearby can join." />
      ) : (
        shown.map((m) => <MatchRow key={m.id} match={m} />)
      )}
      {matches.length > FIRST_MATCHES ? (
        <TextLink tone="light" label={showAll ? 'Show fewer' : `Show all ${matches.length}`} onPress={() => setShowAll((v) => !v)} />
      ) : null}
      {recent.length > 0 ? (
        <View style={{ gap: space.sm, marginTop: space.sm }}>
          <Text style={[type.eyebrow, { color: colors.muted }]}>Recent</Text>
          {recent.slice(0, RECENT_MATCHES).map((m) => (
            <MatchRow key={m.id} match={m} past />
          ))}
        </View>
      ) : null}
    </Section>
  );
}

/** Access and opening hours in two lines; the voting is behind one link. Then directions and the data credits. */
function CourtInfo({ court }: { court: Court }) {
  const facts = useCourtFacts(court);
  const [editing, setEditing] = useState(false);
  const access = accessOf(facts.access.answer);

  return (
    <Section title="Court info">
      <Card style={{ gap: space.sm }}>
        <InfoRow label="Who can play" value={access ? ACCESS_FACT[access].text : 'Not known yet'} note={sourceNote(facts.access, court)} />
        <InfoRow
          label="Opening hours"
          value={facts.hours.answer ? hoursLabel(facts.hours.answer) : 'Not known yet'}
          note={sourceNote(facts.hours, court)}
        />
      </Card>
      <TextLink tone="light" label={editing ? 'Done' : 'Help improve this info'} onPress={() => setEditing((v) => !v)} />
      {editing ? (
        <View style={{ gap: space.md }}>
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
        </View>
      ) : null}
      {/* A missing maps app is logged by openDirections; not worth an error on this page. */}
      <Button label="Get directions" variant="card" icon="directions" onPress={() => openDirections(court)} />
      <Text selectable style={[type.caption, { color: colors.muted, textAlign: 'center' }]}>
        Court data: {SOURCE_CREDITS[court.source]}. Something wrong or missing? Fix it on openstreetmap.org.
      </Text>
    </Section>
  );
}

/** Where an answer comes from: "3 votes", or the map data when nobody voted yet. */
function sourceNote(tally: Tally, court: Court): string | undefined {
  if (tally.source === 'votes') return `${tally.total} ${tally.total === 1 ? 'vote' : 'votes'}`;
  if (tally.source === 'osm') return court.source === 'osm' ? 'OSM' : 'map data';
  return undefined;
}

function InfoRow({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
      <Text style={[type.body, { color: colors.muted }]}>{label}</Text>
      <Text style={[type.label, { color: colors.text, flex: 1, textAlign: 'right' }]}>
        {value}
        {note ? <Text style={[type.caption, { color: colors.muted }]}>{`  (${note})`}</Text> : null}
      </Text>
    </View>
  );
}
