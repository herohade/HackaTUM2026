import { router } from 'expo-router';
import { ScrollView, Text } from 'react-native';

import { Button, Card, Empty, Section } from '@/components/ui';
import { checkOut, isPlaying, useCommunity, useMyCheckIn } from '@/features/community/store';
import { courtTitle, formatTime, formatWhen } from '@/features/courts/format';
import { SPORTS } from '@/features/courts/sports';
import { useCourt, useCourts } from '@/features/courts/use-courts';
import { space, type, useTokens } from '@/theme/tokens';

export default function ProfileScreen() {
  const t = useTokens();
  const myCheckIn = useMyCheckIn();
  const here = useCourt(myCheckIn?.courtId);
  const { matches } = useCommunity();
  const { data: courts = [] } = useCourts();
  const mine = matches.filter(isPlaying).sort((a, b) => a.startsAt - b.startsAt);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.xxl }}>
      <Section title="Right now">
        {myCheckIn && here ? (
          <Card style={{ borderWidth: 2, borderColor: t.live }}>
            <Text style={[type.heading, { color: t.text }]}>
              {SPORTS[here.sport].emoji} {courtTitle(here)}
            </Text>
            <Text style={[type.body, { color: t.muted }]}>Checked in until {formatTime(myCheckIn.until)}</Text>
            <Button label="Leave court" variant="quiet" onPress={checkOut} style={{ marginTop: space.sm }} />
          </Card>
        ) : (
          <Empty text="You're not at a court. Check in from the map when you get there, so others know someone's playing." />
        )}
      </Section>

      <Section title="Your matches">
        {mine.length === 0 ? (
          <Empty text="No matches yet." />
        ) : (
          mine.map((m) => {
            const court = courts.find((c) => c.id === m.courtId);
            return (
              <Card key={m.id}>
                <Text style={[type.label, { color: t.text }]}>{m.title}</Text>
                <Text style={[type.small, { color: t.muted }]}>
                  {formatWhen(m.startsAt)}
                  {court ? `, ${courtTitle(court)}` : ''}
                </Text>
                <Button
                  label="Open court"
                  variant="quiet"
                  onPress={() => router.push({ pathname: '/court/[id]', params: { id: m.courtId } })}
                />
              </Card>
            );
          })
        )}
      </Section>

      {/* TODO(auth): sign-in, display name, favourite sports, notifications */}
      <Text style={[type.small, { color: t.muted }]}>Court data © OpenStreetMap contributors (ODbL).</Text>
    </ScrollView>
  );
}
