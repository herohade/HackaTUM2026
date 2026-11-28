import { useMemo, useState, type ReactNode } from 'react';
import { ScrollView, Text, TextInput, View, type TextStyle } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { LEVEL_LABEL } from '@/components/match-row';
import { Stepper } from '@/components/ui';
import { createMatch } from '@/features/community/store';
import type { Level } from '@/features/community/types';
import type { Court, Sport } from '@/features/courts/osm';
import { colors, radius, space, touch, type } from '@/theme/tokens';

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

const LEVELS = Object.keys(LEVEL_LABEL) as Level[];

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 22;

/** Inside the white card, so the fields sit on the lavender background. */
const INPUT: TextStyle = {
  ...type.body,
  minHeight: touch + space.sm,
  backgroundColor: colors.bg,
  color: colors.text,
  borderRadius: radius.md,
  borderCurve: 'continuous',
  paddingHorizontal: space.lg,
  paddingVertical: space.md,
};

/** Plan a match right on the court page (no separate screen). */
export function NewMatchForm({ court, onDone }: { court: Court; onDone: () => void }) {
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
    onDone();
  };

  return (
    <Card elevation="high" style={{ gap: space.lg }}>
      <Text style={[type.section, { color: colors.text }]}>New match</Text>

      <Field label="Name">
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder={DEFAULT_TITLE[court.sport]}
          placeholderTextColor={colors.muted}
          accessibilityLabel="Match name"
          style={INPUT}
        />
      </Field>

      <Field label="When">
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Chip label="Today" selected={day === 0} onPress={() => pickDay(0)} />
          <Chip label="Tomorrow" selected={day === 1} onPress={() => pickDay(1)} />
        </View>
        {hours.length === 0 ? (
          <Text style={[type.body, { color: colors.muted }]}>It&apos;s late. Plan for tomorrow instead.</Text>
        ) : (
          // Bottom padding leaves room for the chips' shadow, which the scroll view would clip.
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingBottom: space.xs }}>
            {hours.map((h) => (
              <Chip key={h} label={`${h}:00`} selected={hour === h} onPress={() => setHour(h)} />
            ))}
          </ScrollView>
        )}
      </Field>

      <Field label="Players, including you">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <Stepper label="−" accessibilityLabel="One player fewer" onPress={() => setSpots(Math.max(MIN_PLAYERS, spots - 1))} />
          <Text
            accessibilityLabel={`${spots} players`}
            accessibilityLiveRegion="polite"
            style={[type.heading, { color: colors.text, fontVariant: ['tabular-nums'], minWidth: space.xxl, textAlign: 'center' }]}
          >
            {spots}
          </Text>
          <Stepper label="+" accessibilityLabel="One player more" onPress={() => setSpots(Math.min(MAX_PLAYERS, spots + 1))} />
        </View>
      </Field>

      <Field label="Level">
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          {LEVELS.map((l) => (
            <Chip key={l} label={LEVEL_LABEL[l]} selected={level === l} onPress={() => setLevel(l)} />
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

      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button label="Cancel" variant="outline" size="sm" style={{ flex: 1 }} onPress={onDone} />
        <Button label={hour == null ? 'Pick a time' : 'Create match'} size="sm" disabled={hour == null} style={{ flex: 1 }} onPress={create} />
      </View>
    </Card>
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
