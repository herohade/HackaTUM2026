// Home spot community (design 14, Spot.dc.html): a spot's community page. The violet header carries the spot,
// who's playing now and this week's shared goal (community points, features/spot/goal.ts); then the open hour
// and host, the regulars, the spot wall, matches planned right here, "Check in" / "Report a problem", and
// court info with votes and credits. Reaching the weekly goal opens "Community goal reached" once per week;
// hosts (the season's most active regulars) get Host tools from their tile.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { requireAccount } from '@/components/auth/require-account';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { CourtPhotos } from '@/components/court-photos';
import { openDirections } from '@/components/directions';
import { Icon } from '@/components/icon';
import { MatchRow } from '@/components/match-row';
import { NewMatchForm } from '@/components/new-match-form';
import { Pill, type PillTone } from '@/components/pill';
import { MAX_CONTENT_WIDTH, Screen } from '@/components/screen';
import { goBack, ScreenHeader } from '@/components/screen-header';
import { ACCESS_FACT, accessOf } from '@/components/spot/court-facts';
import { CustomHours } from '@/components/spot/custom-hours';
import { HereNow } from '@/components/spot/here-now';
import { RegularsStrip } from '@/components/spot/regulars-strip';
import { SpotActions } from '@/components/spot/spot-actions';
import { badgeName } from '@/components/spot/spot-badge';
import { SpotHeader } from '@/components/spot/spot-header';
import { SpotTiles } from '@/components/spot/spot-tiles';
import { SpotWall } from '@/components/spot/spot-wall';
import { Empty, Section } from '@/components/ui';
import { VoteCard } from '@/components/vote-card';
import { TextLink } from '@/components/welcome-offline/text-link';
import { ACCESS_OPTIONS, hoursLabel, isOpenAt, type Tally } from '@/features/community/facts';
import {
  joinCommunity,
  leaveCommunity,
  useCourtCommunity,
  useCourtFacts,
  useNow,
  useOpenHour,
  vote,
} from '@/features/community/store';
import type { Match } from '@/features/community/types';
import { courtDetails, spotName } from '@/features/courts/format';
import { SOURCE_CREDITS, type Court } from '@/features/courts/osm';
import { SPORTS } from '@/features/courts/sports';
import { useCourt } from '@/features/courts/use-courts';
import { districtOfCourt } from '@/features/districts/districts';
import { useFlag } from '@/features/flags/flags';
import { useUserLocation } from '@/features/location/use-location';
import { ME_ID } from '@/features/profile/store';
import { useHomeSpotId } from '@/features/profile/use-home-spot';
import { spotGoal } from '@/features/spot/goal';
import { usePointsRecords } from '@/features/spot/records';
import { earnBadge, takeCelebration, useSpotWall } from '@/features/spot/store';
import { useSpotHours } from '@/features/spot/use-spot-hours';
import { useSpotPeople } from '@/features/spot/use-spot-people';
import { colors, space, type } from '@/theme/tokens';

/** Upcoming matches shown before "Show all", and past ones under "Recent". */
const FIRST_MATCHES = 2;
const RECENT_MATCHES = 3;

export default function CourtScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const court = useCourt(id);

  if (!court) {
    return (
      <Screen contentStyle={{ gap: space.xl }}>
        <Stack.Screen options={{ headerShown: false }} />
        <ScreenHeader backLabel="Back" />
        <Text style={[type.body, { color: colors.muted }]}>This court isn&apos;t in the map data any more.</Text>
        <Button label="Back to map" onPress={goBack} />
      </Screen>
    );
  }
  return <SpotPage court={court} />;
}

function SpotPage({ court }: { court: Court }) {
  const { hereNow, matches, recent, isMember } = useCourtCommunity(court.id);
  const records = usePointsRecords();
  const location = useUserLocation();
  const openHour = useOpenHour(court.id);
  const homeId = useHomeSpotId();
  const photosOn = useFlag('courtPhotos');
  const now = useNow();
  const wall = useSpotWall(court.id);
  const insets = useSafeAreaInsets();

  const title = spotName(court);
  const district = districtOfCourt(court);
  const isHome = homeId === court.id;
  const eyebrow = isHome ? `Your home spot · ${district.short}` : `${SPORTS[court.sport].label} · ${district.short}`;
  // How many tables (or "number unknown"), floodlit, how far; with the sport when the name doesn't say it.
  const details = isHome && court.name ? `${SPORTS[court.sport].label}, ${courtDetails(court, location)}` : courtDetails(court, location);
  const goal = useMemo(() => spotGoal(records, court.id, now), [records, court.id, now]);
  const { rows, regulars, hosts, iAmHost } = useSpotPeople(court.id);
  const isRegular = isMember || rows.some((r) => r.userId === ME_ID);

  // The weekly goal reached: the badge for every regular, and the celebration once per week.
  useEffect(() => {
    if (!goal.reached || !isRegular) return;
    earnBadge(court.id, goal.week);
    if (takeCelebration(court.id, goal.week)) router.push({ pathname: '/goal/[id]', params: { id: court.id } });
  }, [goal.reached, goal.week, isRegular, court.id]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar style="light" />
      {/* Edge to edge on Android: the end of the page (court data credits) must clear the navigation bar. */}
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + space.xxl }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <SpotHeader title={title} badge={badgeName(court)} eyebrow={eyebrow} details={details} liveCount={hereNow.length} goal={goal} />

        <View style={{ width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: space.gutter, paddingTop: space.lg, gap: space.xl }}>
          {/* Photos behind the courtPhotos feature flag (Developer settings). */}
          {photosOn ? <CourtPhotos court={court} isMember={isMember} /> : null}

          <FactsAndJoin court={court} isMember={isMember} />
          <View style={{ gap: space.sm }}>
            <SpotTiles courtId={court.id} openHour={openHour} host={hosts[0]} iAmHost={iAmHost} />
            {__DEV__ && !iAmHost ? (
              // Testing only (dev builds / Expo Go): hosts are this season's top regulars, rarely you in a demo.
              <TextLink
                tone="light"
                label="Open host tools (testing)"
                onPress={() => router.push({ pathname: '/host-tools/[id]', params: { id: court.id } })}
              />
            ) : null}
          </View>

          <RegularsStrip regulars={regulars} onSeeRanks={isHome ? () => router.dismissTo('/ranks') : undefined} />
          <SpotWall pinned={wall.pinned} posts={wall.posts} now={now} />
          <Matches court={court} matches={matches} recent={recent} />
          <HereNow hereNow={hereNow} />
          <SpotActions court={court} />
          <CourtInfo court={court} />
        </View>
      </ScrollView>
      {/* The header's purple behind the status bar, so its light icons stay readable once the page scrolls. */}
      <View aria-hidden pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: colors.primary }} />
    </View>
  );
}

const FACT_TONE: Record<'good' | 'bad' | 'neutral', PillTone> = { good: 'primarySoft', bad: 'coralSoft', neutral: 'primarySoft' };

/** What's known about access and hours, as small pills; then members and "Join". */
function FactsAndJoin({ court, isMember }: { court: Court; isMember: boolean }) {
  const { memberCount } = useCourtCommunity(court.id);
  const facts = useCourtFacts(court);
  const hours = useSpotHours(court);
  const now = useNow();
  const access = accessOf(facts.access.answer);
  const open = hours.answer ? isOpenAt(hours.answer, new Date(now)) : null;
  const pills: { text: string; tone: 'good' | 'bad' | 'neutral' }[] = [];
  if (access) pills.push(ACCESS_FACT[access]);
  if (open !== null) pills.push(open ? { text: 'Open now', tone: 'good' } : { text: 'Closed now', tone: 'bad' });
  if (court.school) pills.push({ text: 'School grounds', tone: 'neutral' });

  return (
    <View style={{ gap: space.md }}>
      {pills.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {pills.map((p) => (
            <Pill
              key={p.text}
              label={p.text}
              tone={FACT_TONE[p.tone]}
              leading={p.tone === 'good' ? <Icon name="check" size={14} color={colors.primaryText} /> : undefined}
            />
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ flex: 1, gap: space.xxs }}>
          <Text style={[type.label, { color: colors.text }]}>
            {memberCount === 0 ? 'No members yet' : `${memberCount} ${memberCount === 1 ? 'member' : 'members'}`}
          </Text>
          <Text style={[type.caption, { color: colors.muted }]}>
            {isMember ? "You'll hear when someone starts playing." : 'Join to hear when someone starts playing.'}
          </Text>
        </View>
        <Button
          label={isMember ? 'Joined' : 'Join'}
          variant={isMember ? 'outline' : 'primary'}
          size="sm"
          accessibilityHint={isMember ? 'Leave this spot' : 'Hear when someone starts playing here'}
          onPress={() => {
            if (!requireAccount()) return;
            if (isMember) leaveCommunity(court.id);
            else joinCommunity(court.id);
          }}
        />
      </View>
    </View>
  );
}

/** Upcoming matches with "New match" planned right here, then what was played recently. */
function Matches({ court, matches, recent }: { court: Court; matches: Match[]; recent: Match[] }) {
  const [planning, setPlanning] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? matches : matches.slice(0, FIRST_MATCHES);
  const startPlanning = () => {
    if (requireAccount()) setPlanning(true);
  };
  const newMatch = planning ? null : <Button label="New match" variant="outline" size="sm" icon="plus" onPress={startPlanning} />;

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
  const hours = useSpotHours(court);
  const [editing, setEditing] = useState(false);
  const access = accessOf(facts.access.answer);
  // Voting needs an account; closing the votes again doesn't.
  const toggleEditing = () => {
    if (!editing && !requireAccount()) return;
    setEditing((v) => !v);
  };

  return (
    <Section title="Court info">
      <Card style={{ gap: space.sm }}>
        <InfoRow label="Who can play" value={access ? ACCESS_FACT[access].text : 'Not known yet'} note={sourceNote(facts.access, court)} />
        <InfoRow
          label="Opening hours"
          value={hours.answer ? hoursLabel(hours.answer) : 'Not known yet'}
          note={sourceNote(hours, court)}
        />
      </Card>
      <TextLink tone="light" label={editing ? 'Done' : 'Help improve this info'} onPress={toggleEditing} />
      {editing ? (
        <View style={{ gap: space.md }}>
          <VoteCard
            title="Can anyone play here?"
            tally={facts.access}
            labelOf={(v) => ACCESS_OPTIONS.find((o) => o.value === v)?.label ?? v}
            hintOf={(v) => ACCESS_OPTIONS.find((o) => o.value === v)?.hint}
            onVote={(v) => vote(court.id, 'access', v)}
          />
          <VoteCard title="When is it open?" tally={hours} labelOf={hoursLabel} onVote={(v) => vote(court.id, 'hours', v)}>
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
  if (tally.source === 'host') return 'set by a host';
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
