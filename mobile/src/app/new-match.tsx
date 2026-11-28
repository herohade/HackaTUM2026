/**
 * New scheduled match at a court (no design screen; restyled in the Come Play
 * look). Modal with the native header from the root layout, styled here.
 */
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { ScrollView, Text, TextInput, View, type TextStyle } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { OsmCredit } from '@/components/match-result-dispute/osm-credit';
import { Pill } from '@/components/pill';
import { Empty, Stepper } from '@/components/ui';
import { createMatch } from '@/features/community/store';
import type { Level } from '@/features/community/types';
import { spotName } from '@/features/courts/format';
import type { Sport } from '@/features/courts/osm';
import { SPORTS } from '@/features/courts/sports';
import { useCourt } from '@/features/courts/use-courts';
import { colors, fonts, radius, shadow, space, touch, type } from '@/theme/tokens';

const DEFAULT_TITLE: Record<Sport, string> = {
  table_tennis: 'Round the table',
  basketball: 'Pickup game',
  soccer: 'Kickabout',
  beachvolleyball: 'Beach doubles',
  volleyball: 'Volleyball session',
  tennis: 'Tennis singles',
  skateboard: 'Skate session',
  boules: 'Boules evening',
};

const LEVELS: { value: Level; label: string }[] = [
  { value: 'casual', label: 'Casual' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'competitive', label: 'Competitive' },
];

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 22;

const INPUT: TextStyle = {
  ...type.body,
  minHeight: touch + space.sm,
  backgroundColor: colors.card,
  color: colors.text,
  borderRadius: radius.md,
  borderCurve: 'continuous',
  paddingHorizontal: space.lg,
  paddingVertical: space.md,
  boxShadow: shadow.card,
};

export default function NewMatchScreen() {
  const { courtId } = useLocalSearchParams<{ courtId: string }>();
  const court = useCourt(courtId);

  const [title, setTitle] = useState('');
  const [day, setDay] = useState<0 | 1>(0);
  const [hour, setHour] = useState<number | null>(null);
  const [spots, setSpots] = useState(4);
  const [level, setLevel] = useState<Level>('casual');
  const [note, setNote] = useState('');

  // Today: only hours still ahead. Courts are outdoors, so 7:00 to 22:00.
  const hours = useMemo(() => {
    const first = day === 0 ? Math.max(7, new Date().getHours() + 1) : 7;
    return Array.from({ length: Math.max(0, 23 - first) }, (_, i) => first + i);
  }, [day]);

  if (!court) {
    return (
      <Body>
        <HeaderStyle />
        <Empty text="Pick a court on the map first." />
        <Button label="Back" variant="outline" onPress={() => router.back()} />
      </Body>
    );
  }

  const pickDay = (next: 0 | 1) => {
    setDay(next);
    setHour(null);
  };

  const create = () => {
    if (hour == null) return;
    const start = new Date();
    start.setDate(start.getDate() + day);
    start.setHours(hour, 0, 0, 0);
    createMatch({
      courtId: court.id,
      sport: court.sport,
      title: title.trim() || DEFAULT_TITLE[court.sport],
      startsAt: start.getTime(),
      spots,
      level,
      note: note.trim() || undefined,
    });
    router.back();
  };

  return (
    <Body>
      <HeaderStyle />
      <Card style={{ gap: space.sm }}>
        <Pill tone="primarySoft" label={SPORTS[court.sport].label} style={{ alignSelf: 'flex-start' }} />
        <Text style={[type.heading, { color: colors.text }]}>{spotName(court)}</Text>
      </Card>

      <Field label="Name">
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder={DEFAULT_TITLE[court.sport]}
          placeholderTextColor={colors.muted}
          accessibilityLabel="Name"
          style={INPUT}
        />
      </Field>

      <Field label="When">
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Chip label="Today" selected={day === 0} onPress={() => pickDay(0)} />
          <Chip label="Tomorrow" selected={day === 1} onPress={() => pickDay(1)} />
        </View>
        {hours.length === 0 ? (
          <Empty text="It's late. Plan for tomorrow instead." />
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {hours.map((h) => (
              <Chip key={h} label={`${h}:00`} selected={hour === h} onPress={() => setHour(h)} />
            ))}
          </View>
        )}
      </Field>

      <Field label="Players, including you">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <Stepper label="−" accessibilityLabel="One player fewer" onPress={() => setSpots(Math.max(MIN_PLAYERS, spots - 1))} />
          <Text
            accessibilityLabel={`${spots} players`}
            accessibilityLiveRegion="polite"
            style={[type.title, { color: colors.text, fontVariant: ['tabular-nums'], minWidth: space.xxl + space.sm, textAlign: 'center' }]}
          >
            {spots}
          </Text>
          <Stepper label="+" accessibilityLabel="One player more" onPress={() => setSpots(Math.min(MAX_PLAYERS, spots + 1))} />
        </View>
      </Field>

      <Field label="Level">
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          {LEVELS.map((l) => (
            <Chip key={l.value} label={l.label} selected={level === l.value} onPress={() => setLevel(l.value)} />
          ))}
        </View>
      </Field>

      <Field label="Note (optional)">
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Bring your own bats, we have a spare ball"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Note"
          multiline
          style={[INPUT, { minHeight: touch * 2, textAlignVertical: 'top' }]}
        />
      </Field>

      <Button label={hour == null ? 'Pick a time' : 'Create match'} size="lg" disabled={hour == null} onPress={create} />
      <OsmCredit />
    </Body>
  );
}

/** The root layout gives this modal a native header; match it to the look. */
function HeaderStyle() {
  return (
    <Stack.Screen
      options={{
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        headerTintColor: colors.primaryDeep,
        headerTitleStyle: { fontFamily: fonts.heading, color: colors.text },
      }}
    />
  );
}

function Body({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: space.gutter, gap: space.xl }}
    >
      {children}
    </ScrollView>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: space.snug }}>
      <Text style={[type.eyebrow, { color: colors.muted }]}>{label}</Text>
      {children}
    </View>
  );
}
