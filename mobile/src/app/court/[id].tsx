import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { CourtPhotos } from '@/components/court-photos';
import { Leaderboard } from '@/components/leaderboard';
import { MatchRow } from '@/components/match-row';
import { NewMatchForm } from '@/components/new-match-form';
import { Avatars, Button, Empty, Stepper, tap } from '@/components/ui';
import { VoteCard } from '@/components/vote-card';
import { ACCESS_OPTIONS, hoursLabel, isOpenAt, type Access } from '@/features/community/facts';
import {
  CHECK_IN_RADIUS_M,
  checkIn,
  checkOut,
  joinCommunity,
  leaveCommunity,
  useCourtCommunity,
  useCourtFacts,
  useLeaderboard,
  useMyCheckIn,
  useNow,
  vote,
} from '@/features/community/store';
import { courtDetails, courtTitle, formatDistance, formatTime } from '@/features/courts/format';
import { distanceMeters, type Court } from '@/features/courts/osm';
import { SPORTS } from '@/features/courts/sports';
import { useCourt } from '@/features/courts/use-courts';
import { useFlag } from '@/features/flags/flags';
import { useUserLocation } from '@/features/location/use-location';
import { radius, space, type, useTokens } from '@/theme/tokens';

/** Tapping the duration cycles through these. */
const DURATIONS = [60, 120, 30];
const durationLabel = (m: number) => (m < 60 ? `${m} min` : `${m / 60} h`);

const ACCESS_SUMMARY: Record<Access, string> = {
  public: 'Public',
  restricted: 'Open at certain times',
  private: 'Private',
};

export default function CourtScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const court = useCourt(id);

  if (!court) {
    return (
      <View style={{ flex: 1, padding: space.xl, justifyContent: 'center', gap: space.lg }}>
        <Empty text="This court isn't in the map data any more." />
        <Button label="Back to map" onPress={() => router.back()} />
      </View>
    );
  }
  return <CourtDetail court={court} />;
}

/**
 * A court's community page. People first (who's here, regulars, matches);
 * facts and voting are folded away under "Court info".
 */
function CourtDetail({ court }: { court: Court }) {
  const t = useTokens();
  const location = useUserLocation();
  const { hereNow, matches, recent, memberCount, isMember } = useCourtCommunity(court.id);
  const standings = useLeaderboard(court.id);
  const facts = useCourtFacts(court);
  const photosOn = useFlag('courtPhotos');
  const now = useNow();
  const [allRegulars, setAllRegulars] = useState(false);
  const [allMatches, setAllMatches] = useState(false);
  const [planning, setPlanning] = useState(false);

  const sport = SPORTS[court.sport];
  const access = facts.access.answer as Access | undefined;
  const open = facts.hours.answer ? isOpenAt(facts.hours.answer, new Date(now)) : null;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl, gap: space.xl }}>

      {/* Header: photo (feature flag courtPhotos) or a sport-coloured band */}
      {photosOn ? (
        <CourtPhotos court={court} isMember={isMember} />
      ) : (
        <View style={{ height: 96, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: sport.color, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 44 }}>{sport.emoji}</Text>
        </View>
      )}

      <View style={{ gap: space.sm }}>
        <Text style={[type.title, { color: t.text }]} numberOfLines={2}>
          {courtTitle(court)}
        </Text>
        <Text style={[type.small, { color: t.muted }]}>
          {court.name ? `${sport.label}, ` : ''}
          {courtDetails(court, location)}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.xs }}>
          {access && <Fact text={ACCESS_SUMMARY[access]} tone={access === 'private' ? 'bad' : access === 'public' ? 'good' : 'neutral'} />}
          {facts.hours.answer && open != null && <Fact text={open ? 'Open now' : 'Closed now'} tone={open ? 'good' : 'bad'} />}
          {court.school && <Fact text="School grounds" tone="neutral" />}
        </View>
      </View>

      {/* Community: join to hear when people play */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Text style={[type.label, { color: t.text }]}>
            {memberCount === 0 ? 'No members yet' : `${memberCount} ${memberCount === 1 ? 'member' : 'members'}`}
          </Text>
          <Text style={[type.small, { color: t.muted }]}>
            {isMember ? "You'll hear when someone starts playing." : 'Join to hear when someone starts playing.'}
          </Text>
        </View>
        <Button
          label={isMember ? 'Joined ✓' : 'Join'}
          variant={isMember ? 'quiet' : 'primary'}
          style={{ paddingVertical: 10, paddingHorizontal: space.xl }}
          onPress={() => (isMember ? leaveCommunity(court.id) : joinCommunity(court.id))}
        />
      </View>

      <HereNow court={court} hereNow={hereNow} location={location} />

      <Block
        title="Regulars this month"
        action={standings.length > 3 ? { label: allRegulars ? 'Top 3' : 'Show all', onPress: () => setAllRegulars((v) => !v) } : undefined}
      >
        <Leaderboard standings={standings} limit={allRegulars ? 50 : 3} />
      </Block>

      <Block title="Matches" action={planning ? undefined : { label: 'New match', onPress: () => setPlanning(true) }}>
        {planning && <NewMatchForm court={court} onDone={() => setPlanning(false)} />}
        {matches.length === 0 ? (
          <Empty text="Nothing planned yet. Start a match and people nearby can join." />
        ) : (
          <>
            {(allMatches ? matches : matches.slice(0, 2)).map((m) => (
              <MatchRow key={m.id} match={m} />
            ))}
            {matches.length > 2 && (
              <TextButton label={allMatches ? 'Show fewer' : `Show all ${matches.length}`} onPress={() => setAllMatches((v) => !v)} />
            )}
          </>
        )}
        {recent.length > 0 && (
          <View style={{ gap: space.sm, marginTop: space.sm }}>
            <Text style={[type.small, { color: t.muted, fontWeight: '700' }]}>Recent</Text>
            {recent.slice(0, 3).map((m) => (
              <MatchRow key={m.id} match={m} past />
            ))}
          </View>
        )}
      </Block>

      <CourtInfo court={court} facts={facts} />
    </ScrollView>
  );
}

/** Who's here, and the one button that matters most at a court. */
function HereNow({ court, hereNow, location }: { court: Court; hereNow: ReturnType<typeof useCourtCommunity>['hereNow']; location: { lat: number; lon: number } | null }) {
  const t = useTokens();
  const myCheckIn = useMyCheckIn();
  const [minutes, setMinutes] = useState(DURATIONS[0]);
  const [error, setError] = useState<string | null>(null);
  const imHere = myCheckIn?.courtId === court.id;
  const live = hereNow.length > 0;
  const fg = live ? t.onLive : t.text;

  const tryCheckIn = () => {
    const distance = location ? distanceMeters(location.lat, location.lon, court.lat, court.lon) : null;
    if (distance == null) setError('Turn on location so we can see you are at the court.');
    else if (distance > CHECK_IN_RADIUS_M) setError(`You're ${formatDistance(distance)}. Check in when you're at the court.`);
    else {
      setError(null);
      checkIn(court.id, minutes, location);
    }
  };

  return (
    <View style={{ backgroundColor: live ? t.live : t.card, borderRadius: radius.lg, borderCurve: 'continuous', padding: space.lg, gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
        <Text style={[type.heading, { color: fg, flex: 1 }]}>
          {live ? `${hereNow.length} playing now` : 'Nobody here right now'}
        </Text>
        {live && <Avatars users={hereNow.map((c) => c.user)} max={4} />}
      </View>

      {imHere ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Text style={[type.body, { color: fg, flex: 1 }]}>You&apos;re here until {formatTime(myCheckIn.until)}</Text>
          <Button label="Leave" variant="primary" style={{ paddingVertical: 10 }} onPress={checkOut} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Button label="I'm here" variant={live ? 'primary' : 'live'} style={{ flex: 1 }} onPress={tryCheckIn} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Stay for ${durationLabel(minutes)}, tap to change`}
            onPress={() => {
              tap();
              setMinutes(DURATIONS[(DURATIONS.indexOf(minutes) + 1) % DURATIONS.length]);
            }}
            style={{ paddingVertical: 14, paddingHorizontal: space.md, borderRadius: radius.pill, borderWidth: 1, borderColor: live ? 'rgba(20,24,28,0.25)' : t.line }}
          >
            <Text style={[type.label, { color: fg, fontVariant: ['tabular-nums'] }]}>for {durationLabel(minutes)}</Text>
          </Pressable>
        </View>
      )}

      {error && (
        <View style={{ gap: space.sm }}>
          <Text selectable style={[type.small, { color: live ? t.onLive : t.danger }]}>
            {error}
          </Text>
          {__DEV__ && (
            // Testing only (dev builds / Expo Go): demos rarely happen at a court.
            <TextButton
              label="Check in anyway (testing)"
              onPress={() => {
                setError(null);
                checkIn(court.id, minutes, { lat: court.lat, lon: court.lon });
              }}
            />
          )}
        </View>
      )}
    </View>
  );
}

/** Access and opening hours in two lines; the voting is behind one button. */
function CourtInfo({ court, facts }: { court: Court; facts: ReturnType<typeof useCourtFacts> }) {
  const t = useTokens();
  const [editing, setEditing] = useState(false);
  const access = facts.access.answer as Access | undefined;
  const row = (label: string, value: string, votes: number, source: string) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
      <Text style={[type.body, { color: t.muted }]}>{label}</Text>
      <Text style={[type.body, { color: t.text, flex: 1, textAlign: 'right' }]}>
        {value}
        <Text style={[type.small, { color: t.muted }]}>{source === 'votes' ? `  (${votes} votes)` : source === 'osm' ? '  (OSM)' : ''}</Text>
      </Text>
    </View>
  );

  return (
    <Block title="Court info">
      <View style={{ backgroundColor: t.card, borderRadius: radius.md, borderCurve: 'continuous', padding: space.lg, gap: space.sm }}>
        {row('Who can play', access ? ACCESS_SUMMARY[access] : 'Not known yet', facts.access.total, facts.access.source)}
        {row('Opening hours', facts.hours.answer ? hoursLabel(facts.hours.answer) : 'Not known yet', facts.hours.total, facts.hours.source)}
      </View>
      <TextButton label={editing ? 'Done' : 'Help improve this info'} onPress={() => setEditing((v) => !v)} />
      {editing && (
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
      )}
      <Button label="Get directions" variant="quiet" onPress={() => openDirections(court.lat, court.lon, courtTitle(court))} />
      <Text style={[type.small, { color: t.muted, textAlign: 'center' }]}>Court data © OpenStreetMap contributors</Text>
    </Block>
  );
}

function Block({ title, action, children }: { title: string; action?: { label: string; onPress: () => void }; children: React.ReactNode }) {
  const t = useTokens();
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={[type.heading, { color: t.text }]}>{title}</Text>
        {action && <TextButton label={action.label} onPress={action.onPress} />}
      </View>
      {children}
    </View>
  );
}

function TextButton({ label, onPress }: { label: string; onPress: () => void }) {
  const t = useTokens();
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={8}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({ paddingVertical: space.xs, opacity: pressed ? 0.6 : 1 })}
    >
      <Text style={[type.label, { color: t.text, textDecorationLine: 'underline' }]}>{label}</Text>
    </Pressable>
  );
}

function Fact({ text, tone }: { text: string; tone: 'good' | 'bad' | 'neutral' }) {
  const t = useTokens();
  const color = tone === 'good' ? t.good : tone === 'bad' ? t.danger : t.muted;
  return (
    <View style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: color, paddingVertical: 3, paddingHorizontal: space.md }}>
      <Text style={[type.small, { color, fontWeight: '700' }]}>{text}</Text>
    </View>
  );
}

/** "None of these": vote for a specific from–to range. */
function CustomHours({ onSubmit }: { onSubmit: (value: string) => void }) {
  const t = useTokens();
  const [openForm, setOpenForm] = useState(false);
  const [from, setFrom] = useState(8);
  const [to, setTo] = useState(22);

  if (!openForm) {
    return <Button label="Other hours" variant="quiet" onPress={() => setOpenForm(true)} />;
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
        {[
          { label: 'From', value: from, set: (n: number) => setFrom(Math.max(0, Math.min(to - 1, n))) },
          { label: 'To', value: to, set: (n: number) => setTo(Math.min(24, Math.max(from + 1, n))) },
        ].map((f) => (
          <View key={f.label} style={{ alignItems: 'center', gap: space.sm }}>
            <Text style={[type.small, { color: t.muted }]}>{f.label}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <Stepper label="−" onPress={() => f.set(f.value - 1)} />
              <Text style={[type.heading, { color: t.text, fontVariant: ['tabular-nums'], minWidth: 56, textAlign: 'center' }]}>{f.value}:00</Text>
              <Stepper label="+" onPress={() => f.set(f.value + 1)} />
            </View>
          </View>
        ))}
      </View>
      <Button
        label={`Vote for ${from}:00 to ${to}:00`}
        onPress={() => {
          onSubmit(`${pad(from)}-${pad(to)}`);
          setOpenForm(false);
        }}
      />
    </View>
  );
}

function openDirections(lat: number, lon: number, label: string) {
  const q = encodeURIComponent(label);
  const url =
    process.env.EXPO_OS === 'ios'
      ? `maps:?q=${q}&ll=${lat},${lon}`
      : process.env.EXPO_OS === 'android'
        ? `geo:${lat},${lon}?q=${lat},${lon}(${q})`
        : `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=18/${lat}/${lon}`;
  Linking.openURL(url).catch(() => {});
}
