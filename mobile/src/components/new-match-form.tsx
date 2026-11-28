import { useMemo, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';

import { Button, Chip, Stepper } from '@/components/ui';
import { createMatch } from '@/features/community/store';
import type { Level } from '@/features/community/types';
import type { Court } from '@/features/courts/osm';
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

/** Plan a match right on the community page (no separate screen). */
export function NewMatchForm({ court, onDone }: { court: Court; onDone: () => void }) {
  const t = useTokens();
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

  const input = { backgroundColor: t.bg, color: t.text, borderRadius: radius.sm, padding: space.md, fontSize: 16 };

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
    <View style={{ backgroundColor: t.card, borderRadius: radius.md, borderCurve: 'continuous', padding: space.lg, gap: space.lg }}>
      <TextInput value={title} onChangeText={setTitle} placeholder={DEFAULT_TITLE[court.sport]} placeholderTextColor={t.muted} style={input} accessibilityLabel="Match name" />

      <View style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Chip label="Today" selected={day === 0} onPress={() => { setDay(0); setHour(null); }} />
          <Chip label="Tomorrow" selected={day === 1} onPress={() => { setDay(1); setHour(null); }} />
        </View>
        {hours.length === 0 ? (
          <Text style={[type.small, { color: t.muted }]}>It&apos;s late. Plan for tomorrow instead.</Text>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            {hours.map((h) => (
              <Chip key={h} label={`${h}:00`} selected={hour === h} onPress={() => setHour(h)} />
            ))}
          </ScrollView>
        )}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={[type.label, { color: t.muted }]}>Players, incl. you</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Stepper label="−" onPress={() => setSpots(Math.max(2, spots - 1))} />
          <Text style={[type.heading, { color: t.text, fontVariant: ['tabular-nums'], minWidth: 28, textAlign: 'center' }]}>{spots}</Text>
          <Stepper label="+" onPress={() => setSpots(Math.min(22, spots + 1))} />
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
        {LEVELS.map((l) => (
          <Chip key={l.value} label={l.label} selected={level === l.value} onPress={() => setLevel(l.value)} />
        ))}
      </View>

      <TextInput value={note} onChangeText={setNote} placeholder="Note, e.g. bring your own bats" placeholderTextColor={t.muted} style={input} accessibilityLabel="Note" />

      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button label="Cancel" variant="quiet" style={{ flex: 1 }} onPress={onDone} />
        <Button label={hour == null ? 'Pick a time' : 'Create'} disabled={hour == null} style={{ flex: 1 }} onPress={create} />
      </View>
    </View>
  );
}
