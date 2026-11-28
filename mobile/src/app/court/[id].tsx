import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { CourtPhotos } from '@/components/court-photos';
import { Leaderboard } from '@/components/leaderboard';
import { MatchCard } from '@/components/match-card';
import { Avatars, Button, Chip, Empty, Section, Stepper } from '@/components/ui';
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
import { distanceMeters, SOURCE_CREDITS, type Court } from '@/features/courts/osm';
import { SPORTS } from '@/features/courts/sports';
import { useCourt } from '@/features/courts/use-courts';
import { useUserLocation } from '@/features/location/use-location';
import { radius, space, type, useTokens } from '@/theme/tokens';

const DURATIONS = [
  { label: '30 min', minutes: 30 },
  { label: '1 hour', minutes: 60 },
  { label: '2 hours', minutes: 120 },
];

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

function CourtDetail({ court }: { court: Court }) {
  const t = useTokens();
  const location = useUserLocation();
  const { hereNow, matches, memberCount, isMember } = useCourtCommunity(court.id);
  const standings = useLeaderboard(court.id);
  const facts = useCourtFacts(court);
  const myCheckIn = useMyCheckIn();
  const now = useNow();
  const [minutes, setMinutes] = useState(60);
  const [checkInError, setCheckInError] = useState<string | null>(null);

  const distance = location ? distanceMeters(location.lat, location.lon, court.lat, court.lon) : null;
  const tryCheckIn = () => {
    if (distance == null) {
      setCheckInError('Turn on location so we can see you are at the court.');
    } else if (distance > CHECK_IN_RADIUS_M) {
      setCheckInError(`You're ${formatDistance(distance)}. Check in when you're at the court.`);
    } else {
      setCheckInError(null);
      checkIn(court.id, minutes, location);
    }
  };

  const sport = SPORTS[court.sport];
  const imHere = myCheckIn?.courtId === court.id;
  const elsewhere = myCheckIn && !imHere;
  const access = facts.access.answer as Access | undefined;
  const open = facts.hours.answer ? isOpenAt(facts.hours.answer, new Date(now)) : null;

  return (
    <ScrollView contentContainerStyle={{ padding: space.xl, paddingTop: space.xxl, gap: space.xxl }}>
      {/* Photos (feature flag courtPhotos, Developer settings) */}
      <CourtPhotos court={court} isMember={isMember} />

      {/* Header */}
      <View style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', gap: space.lg, alignItems: 'center' }}>
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: radius.md,
              borderCurve: 'continuous',
              backgroundColor: sport.color,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ fontSize: 28 }}>{sport.emoji}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[type.title, { color: t.text }]} numberOfLines={2}>
              {courtTitle(court)}
            </Text>
            <Text style={[type.small, { color: t.muted }]}>
              {court.name ? `${sport.label}, ` : ''}
              {courtDetails(court, location)}
            </Text>
          </View>
        </View>

        {/* What you need to know before going: answered by votes, else OSM */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          <Fact
            text={access ? ACCESS_SUMMARY[access] : 'Access unknown'}
            tone={access === 'private' ? 'bad' : access === 'public' ? 'good' : 'neutral'}
          />
          {court.school && <Fact text="On school grounds" tone="neutral" />}
          {facts.hours.answer && (
            <Fact
              text={`${open === true ? 'Open now' : open === false ? 'Closed now' : 'Hours'}: ${hoursLabel(facts.hours.answer)}`}
              tone={open === false ? 'bad' : open ? 'good' : 'neutral'}
            />
          )}
        </View>

        {/* Community: members hear about every check-in here */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Text style={[type.small, { color: t.muted, flex: 1 }]}>
            {memberCount === 0
              ? 'No members yet. Join to hear when someone starts playing here.'
              : `${memberCount} ${memberCount === 1 ? 'member' : 'members'}. ${
                  isMember ? "You'll get a notification when someone checks in." : 'Join to hear when someone starts playing.'
                }`}
          </Text>
          <Button
            label={isMember ? 'Joined' : 'Join'}
            variant={isMember ? 'quiet' : 'primary'}
            style={{ paddingVertical: 10, paddingHorizontal: space.lg }}
            onPress={() => (isMember ? leaveCommunity(court.id) : joinCommunity(court.id))}
          />
        </View>
      </View>

      {/* Here now + check-in: the heart of the app */}
      <View
        style={{
          backgroundColor: hereNow.length > 0 ? t.live : t.card,
          borderRadius: radius.lg,
          borderCurve: 'continuous',
          padding: space.xl,
          gap: space.lg,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={[type.heading, { color: hereNow.length > 0 ? t.onLive : t.text, fontVariant: ['tabular-nums'] }]}>
            {hereNow.length === 0
              ? 'Nobody here right now'
              : `${hereNow.length} ${hereNow.length === 1 ? 'person' : 'people'} here now`}
          </Text>
          {hereNow.length > 0 && <Avatars users={hereNow.map((c) => c.user)} />}
        </View>

        {imHere ? (
          <View style={{ gap: space.md }}>
            <Text style={[type.body, { color: t.onLive }]}>You&apos;re checked in until {formatTime(myCheckIn.until)}.</Text>
            <Button label="Leave court" variant="primary" onPress={checkOut} />
          </View>
        ) : (
          <View style={{ gap: space.md }}>
            <Text style={[type.small, { color: hereNow.length > 0 ? t.onLive : t.muted }]}>
              {elsewhere
                ? 'Checking in here ends your other check-in.'
                : 'Check in so others know the court is in use and can come join.'}
            </Text>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              {DURATIONS.map((d) => (
                <Chip key={d.minutes} label={d.label} selected={minutes === d.minutes} onPress={() => setMinutes(d.minutes)} />
              ))}
            </View>
            <Button label="I'm here" variant={hereNow.length > 0 ? 'primary' : 'live'} onPress={tryCheckIn} />
            {checkInError && (
              <View style={{ gap: space.sm }}>
                <Text selectable style={[type.small, { color: hereNow.length > 0 ? t.onLive : t.danger }]}>
                  {checkInError}
                </Text>
                {__DEV__ && (
                  // Testing only (dev builds / Expo Go): demos rarely happen at a court.
                  <Button
                    label="Check in anyway (testing)"
                    variant="quiet"
                    onPress={() => {
                      setCheckInError(null);
                      // Pretend to stand at the court. Dev builds only.
                      checkIn(court.id, minutes, { lat: court.lat, lon: court.lon });
                    }}
                  />
                )}
              </View>
            )}
          </View>
        )}
      </View>

      <Section title="Regulars this month">
        <Leaderboard standings={standings} />
      </Section>

      <Section
        title="Matches"
        action={
          <Button
            label="New match"
            variant="quiet"
            style={{ paddingVertical: 8, paddingHorizontal: space.lg }}
            onPress={() => router.push({ pathname: '/new-match', params: { courtId: court.id } })}
          />
        }
      >
        {matches.length === 0 ? (
          <Empty text="No matches planned here. Start one and people nearby can join." />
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
        <VoteCard
          title="When is it open?"
          tally={facts.hours}
          labelOf={hoursLabel}
          onVote={(v) => vote(court.id, 'hours', v)}
        >
          <CustomHours onSubmit={(v) => vote(court.id, 'hours', v)} />
        </VoteCard>
      </Section>

      <View style={{ gap: space.md }}>
        <Button label="Get directions" variant="quiet" onPress={() => openDirections(court.lat, court.lon, courtTitle(court))} />
        <Text style={[type.small, { color: t.muted, textAlign: 'center' }]}>
          Court data: {SOURCE_CREDITS[court.source]}. Something wrong or missing? Fix it on openstreetmap.org.
        </Text>
      </View>
    </ScrollView>
  );
}

function Fact({ text, tone }: { text: string; tone: 'good' | 'bad' | 'neutral' }) {
  const t = useTokens();
  const color = tone === 'good' ? t.good : tone === 'bad' ? t.danger : t.muted;
  return (
    <View
      style={{
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: color,
        paddingVertical: 4,
        paddingHorizontal: space.md,
      }}
    >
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
              <Text style={[type.heading, { color: t.text, fontVariant: ['tabular-nums'], minWidth: 56, textAlign: 'center' }]}>
                {f.value}:00
              </Text>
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
