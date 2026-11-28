import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { Button, Chip, Empty, tap } from '@/components/ui';
import { createMatch } from '@/features/community/store';
import type { Level } from '@/features/community/types';
import { courtTitle } from '@/features/courts/format';
import { SPORTS } from '@/features/courts/sports';
import { useCourt } from '@/features/courts/use-courts';
import { radius, space, type, useTokens } from '@/theme/tokens';

const DEFAULT_TITLE: Record<string, string> = {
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

export default function NewMatchScreen() {
  const t = useTokens();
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

  if (!court) return <Empty text="Pick a court on the map first." />;

  const sport = SPORTS[court.sport];
  const input = {
    backgroundColor: t.card,
    color: t.text,
    borderRadius: radius.sm,
    borderCurve: 'continuous' as const,
    padding: space.md,
    fontSize: 16,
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
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: space.lg, gap: space.xl }}
    >
      <Text style={[type.label, { color: sport.color }]}>
        {sport.emoji} {courtTitle(court)}
      </Text>

      <Field label="Name">
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder={DEFAULT_TITLE[court.sport]}
          placeholderTextColor={t.muted}
          style={input}
        />
      </Field>

      <Field label="When">
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Chip label="Today" selected={day === 0} onPress={() => { setDay(0); setHour(null); }} />
          <Chip label="Tomorrow" selected={day === 1} onPress={() => { setDay(1); setHour(null); }} />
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
          <Stepper label="−" onPress={() => setSpots(Math.max(2, spots - 1))} />
          <Text style={[type.title, { color: t.text, fontVariant: ['tabular-nums'], minWidth: 40, textAlign: 'center' }]}>
            {spots}
          </Text>
          <Stepper label="+" onPress={() => setSpots(Math.min(22, spots + 1))} />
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
          placeholderTextColor={t.muted}
          multiline
          style={[input, { minHeight: 80, textAlignVertical: 'top' }]}
        />
      </Field>

      <Button label={hour == null ? 'Pick a time' : 'Create match'} disabled={hour == null} onPress={create} />
    </ScrollView>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const t = useTokens();
  return (
    <View style={{ gap: space.sm }}>
      <Text style={[type.label, { color: t.muted }]}>{label}</Text>
      {children}
    </View>
  );
}

function Stepper({ label, onPress }: { label: string; onPress: () => void }) {
  const t = useTokens();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tap();
        onPress();
      }}
      style={{
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: t.card,
        borderWidth: 1,
        borderColor: t.line,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={[type.heading, { color: t.text }]}>{label}</Text>
    </Pressable>
  );
}
