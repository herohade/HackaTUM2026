import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { MatchCard } from '@/components/match-card';
import { Avatars, Button, Chip, Empty, Section } from '@/components/ui';
import { checkIn, checkOut, useCourtCommunity, useMyCheckIn } from '@/features/community/store';
import { courtDetails, courtTitle, formatTime } from '@/features/courts/format';
import { SPORTS } from '@/features/courts/sports';
import { useCourt } from '@/features/courts/use-courts';
import { useUserLocation } from '@/features/location/use-location';
import { radius, space, type, useTokens } from '@/theme/tokens';

const DURATIONS = [
  { label: '30 min', minutes: 30 },
  { label: '1 hour', minutes: 60 },
  { label: '2 hours', minutes: 120 },
];

export default function CourtScreen() {
  const t = useTokens();
  const { id } = useLocalSearchParams<{ id: string }>();
  const court = useCourt(id);
  const location = useUserLocation();
  const { hereNow, matches } = useCourtCommunity(id);
  const myCheckIn = useMyCheckIn();
  const [minutes, setMinutes] = useState(60);

  if (!court) {
    return (
      <View style={{ flex: 1, padding: space.xl, justifyContent: 'center', gap: space.lg }}>
        <Empty text="This court isn't in the map data any more." />
        <Button label="Back to map" onPress={() => router.back()} />
      </View>
    );
  }

  const sport = SPORTS[court.sport];
  const imHere = myCheckIn?.courtId === court.id;
  const elsewhere = myCheckIn && !imHere;

  return (
    <ScrollView contentContainerStyle={{ padding: space.xl, paddingTop: space.xxl, gap: space.xxl }}>
      {/* Header */}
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
            <Button
              label="I'm here"
              variant={hereNow.length > 0 ? 'primary' : 'live'}
              onPress={() => checkIn(court.id, minutes)}
            />
          </View>
        )}
      </View>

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

      <View style={{ gap: space.md }}>
        <Button label="Get directions" variant="quiet" onPress={() => openDirections(court.lat, court.lon, courtTitle(court))} />
        <Text style={[type.small, { color: t.muted, textAlign: 'center' }]}>
          Court data © OpenStreetMap contributors. Something wrong? Fix it on openstreetmap.org.
        </Text>
      </View>
    </ScrollView>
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
