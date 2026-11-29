import { useMemo, useState, type ReactNode } from 'react';
import { ScrollView, Text, TextInput, View, type TextStyle } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { LEVEL_LABEL } from '@/components/match-row';
import { Stepper } from '@/components/ui';
import { canStartNow, hoursLabel, matchStartHours } from '@/features/community/facts';
import { createMatch } from '@/features/community/store';
import type { Level } from '@/features/community/types';
import type { Court, Sport } from '@/features/courts/osm';
import { type Key, useT } from '@/features/i18n';
import { useSpotHours } from '@/features/spot/use-spot-hours';
import { colors, radius, space, touch, type } from '@/theme/tokens';

const DEFAULT_TITLE: Record<Sport, Key> = {
  table_tennis: 'newMatch.title.table_tennis',
  basketball: 'newMatch.title.basketball',
  soccer: 'newMatch.title.soccer',
  beachvolleyball: 'newMatch.title.beachvolleyball',
  volleyball: 'newMatch.title.volleyball',
  tennis: 'newMatch.title.tennis',
  skateboard: 'newMatch.title.skateboard',
  boules: 'newMatch.title.boules',
};

const LEVELS = Object.keys(LEVEL_LABEL) as Level[];

/** The "Now" chip's value in `hour` (a real hour is 0–23). */
const NOW = -1;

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
  const t = useT();
  const [title, setTitle] = useState('');
  const [day, setDay] = useState<0 | 1>(0);
  const [hour, setHour] = useState<number | null>(null);
  const [spots, setSpots] = useState(4);
  const [level, setLevel] = useState<Level>('casual');
  const [note, setNote] = useState('');

  // The court's opening hours (votes, else OpenStreetMap); unknown: 7:00 to midnight.
  const openingHours = useSpotHours(court).answer;
  const now = new Date();
  const startNowOk = day === 0 && canStartNow(openingHours, now);
  const hours = useMemo(() => {
    const date = new Date();
    date.setDate(date.getDate() + day);
    return matchStartHours(openingHours, date, new Date());
  }, [day, openingHours]);

  const pickDay = (next: 0 | 1) => {
    setDay(next);
    setHour(null);
  };

  const create = () => {
    if (hour == null) return;
    const start = new Date();
    if (hour !== NOW) {
      start.setDate(start.getDate() + day);
      start.setHours(hour, 0, 0, 0);
    }
    createMatch({
      courtId: court.id,
      sport: court.sport,
      title: title.trim() || t(DEFAULT_TITLE[court.sport]),
      startsAt: start.getTime(),
      spots,
      level,
      note: note.trim() || undefined,
    });
    onDone();
  };

  return (
    <Card elevation="high" style={{ gap: space.lg }}>
      <Text style={[type.section, { color: colors.text }]}>{t('court.newMatch')}</Text>

      <Field label={t('newMatch.name')}>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder={t(DEFAULT_TITLE[court.sport])}
          placeholderTextColor={colors.muted}
          accessibilityLabel={t('newMatch.nameA11y')}
          style={INPUT}
        />
      </Field>

      <Field label={t('newMatch.when')}>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Chip label={t('day.today')} selected={day === 0} onPress={() => pickDay(0)} />
          <Chip label={t('newMatch.tomorrow')} selected={day === 1} onPress={() => pickDay(1)} />
        </View>
        {hours.length === 0 && !startNowOk ? (
          <Text style={[type.body, { color: colors.muted }]}>
            {day === 0 ? t('newMatch.noTimesToday') : t('newMatch.closedTomorrow')}
          </Text>
        ) : (
          // Bottom padding leaves room for the chips' shadow, which the scroll view would clip.
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingBottom: space.xs }}>
            {startNowOk ? <Chip label={t('newMatch.now')} selected={hour === NOW} onPress={() => setHour(NOW)} /> : null}
            {hours.map((h) => (
              <Chip key={h} label={`${h}:00`} selected={hour === h} onPress={() => setHour(h)} />
            ))}
          </ScrollView>
        )}
        <Text style={[type.caption, { color: colors.muted }]}>
          {openingHours ? t('newMatch.open', { hours: hoursLabel(openingHours) }) : t('newMatch.hoursUnknown')}
        </Text>
      </Field>

      <Field label={t('newMatch.players')}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <Stepper label="−" accessibilityLabel={t('newMatch.fewer')} onPress={() => setSpots(Math.max(MIN_PLAYERS, spots - 1))} />
          <Text
            accessibilityLabel={t('newMatch.playersA11y', { count: spots })}
            accessibilityLiveRegion="polite"
            style={[type.heading, { color: colors.text, fontVariant: ['tabular-nums'], minWidth: space.xxl, textAlign: 'center' }]}
          >
            {spots}
          </Text>
          <Stepper label="+" accessibilityLabel={t('newMatch.more')} onPress={() => setSpots(Math.min(MAX_PLAYERS, spots + 1))} />
        </View>
      </Field>

      <Field label={t('newMatch.level')}>
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          {LEVELS.map((l) => (
            <Chip key={l} label={t(LEVEL_LABEL[l])} selected={level === l} onPress={() => setLevel(l)} />
          ))}
        </View>
      </Field>

      <Field label={t('newMatch.note')}>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder={t('newMatch.notePlaceholder')}
          placeholderTextColor={colors.muted}
          accessibilityLabel={t('newMatch.noteA11y')}
          multiline
          style={[INPUT, { minHeight: touch * 2, textAlignVertical: 'top' }]}
        />
      </Field>

      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button label={t('common.cancel')} variant="outline" size="sm" style={{ flex: 1 }} onPress={onDone} />
        <Button label={hour == null ? t('newMatch.pickTime') : t('newMatch.create')} size="sm" disabled={hour == null} style={{ flex: 1 }} onPress={create} />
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
