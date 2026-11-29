// The bottom of the Home spot community page (design 14): orange "Check in" and "Report a problem".
// Checking in works like everywhere else (finds a buddy, or "Nobody here yet"); once you're here it says
// until when, with "Leave". "Report a problem" opens a short form; the report waits on the spot wall until a
// host checks it.
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { requireAccount } from '@/components/auth/require-account';
import { Button } from '@/components/button';
import { CheckInRefusalNotice } from '@/components/check-in-refusal';
import { tap } from '@/components/tap';
import { useCheckIn } from '@/components/use-check-in';
import { CHECK_IN_DURATIONS, DEFAULT_CHECK_IN_MINUTES } from '@/features/community/check-in';
import { checkOut, useMyCheckIn } from '@/features/community/store';
import { formatTime } from '@/features/courts/format';
import type { Court } from '@/features/courts/osm';
import type { CheckInRefusal } from '@/features/games/check-in-flow';
import { useT } from '@/features/i18n';
import { requestLocation } from '@/features/location/use-location';
import { useMe } from '@/features/profile/store';
import { NOTE_MAX, reportProblem } from '@/features/spot/store';
import { colors, radius, space, type } from '@/theme/tokens';

export function SpotActions({ court }: { court: Court }) {
  const t = useT();
  const myCheckIn = useMyCheckIn();
  const me = useMe();
  const { checkIn, checkInAnyway } = useCheckIn({ navigate: 'push' });
  const [minutes, setMinutes] = useState<number>(DEFAULT_CHECK_IN_MINUTES);
  const [refusal, setRefusal] = useState<CheckInRefusal | null>(null);
  const [reporting, setReporting] = useState(false);
  const [report, setReport] = useState('');
  const [sent, setSent] = useState(false);
  const imHere = myCheckIn?.courtId === court.id;
  const duration = CHECK_IN_DURATIONS.find((d) => d.minutes === minutes) ?? CHECK_IN_DURATIONS[1];

  const nextDuration = () => {
    tap();
    const i = CHECK_IN_DURATIONS.findIndex((d) => d.minutes === minutes);
    setMinutes(CHECK_IN_DURATIONS[(i + 1) % CHECK_IN_DURATIONS.length].minutes);
  };
  const sendReport = () => {
    reportProblem(court.id, me, report);
    setReport('');
    setReporting(false);
    setSent(true);
  };

  return (
    <View style={{ gap: space.md }}>
      {reporting ? (
        <View style={{ backgroundColor: colors.card, borderRadius: radius.xl, borderCurve: 'continuous', padding: space.lg, gap: space.snug }}>
          <Text nativeID="reportLabel" style={[type.label, { color: colors.text }]}>
            {t('spot.whatsBroken')}
          </Text>
          <TextInput
            aria-labelledby="reportLabel"
            value={report}
            onChangeText={setReport}
            placeholder={t('spot.reportPlaceholder')}
            placeholderTextColor={colors.muted}
            maxLength={NOTE_MAX}
            multiline
            style={[
              type.body,
              { minHeight: 48, borderWidth: 2, borderColor: colors.outline, borderRadius: radius.sm, paddingHorizontal: space.md, paddingVertical: space.snug, color: colors.text },
            ]}
          />
          <Text style={[type.caption, { color: colors.muted }]}>{t('spot.reportNote')}</Text>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button label={t('common.cancel')} variant="outline" size="sm" style={{ flex: 1 }} onPress={() => setReporting(false)} />
            <Button label={t('spot.reportIt')} size="sm" style={{ flex: 1 }} disabled={!report.trim()} onPress={sendReport} />
          </View>
        </View>
      ) : null}
      {sent && !reporting ? (
        <Text accessibilityLiveRegion="polite" style={[type.caption, { color: colors.good, textAlign: 'center' }]}>
          {t('spot.reportSent')}
        </Text>
      ) : null}

      {refusal ? (
        <CheckInRefusalNotice
          refusal={refusal}
          onCheckInAnyway={() => setRefusal(checkInAnyway(court, minutes))}
          onTurnOnLocation={() => requestLocation().catch((e) => console.warn('Could not ask for location:', e))}
        />
      ) : null}

      {imHere ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.snug }}>
          <View style={{ flex: 1, backgroundColor: colors.liveSoft, borderRadius: radius.xl, padding: space.md }}>
            <Text style={[type.label, { color: colors.onLiveSoft }]}>{t('home.hereUntil', { time: formatTime(myCheckIn.until) })}</Text>
          </View>
          <Button label={t('homeSpot.leave')} variant="outline" onPress={checkOut} />
        </View>
      ) : (
        // "Check in" and how long share the whole row; "Report a problem" gets its own line below, so on a
        // narrow phone the orange button never squeezes to a syllable per line.
        <View style={{ flexDirection: 'row', gap: space.snug, alignItems: 'stretch' }}>
          <Button
            label={t('homeSpot.checkIn')}
            variant="orange"
            style={{ flex: 1 }}
            accessibilityHint={t('spot.checkInHint', { duration: duration.label })}
            onPress={() => setRefusal(checkIn(court, minutes))}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('spot.stayFor', { duration: duration.label })}
            onPress={nextDuration}
            style={({ pressed }) => ({
              minWidth: 88,
              borderRadius: radius.xl,
              borderCurve: 'continuous',
              borderWidth: 2,
              borderColor: colors.outline,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: space.md,
              paddingVertical: space.xs,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text style={[type.tab, { color: colors.muted }]}>{t('spot.for')}</Text>
            <Text numberOfLines={1} style={[type.chip, { color: colors.text }]}>
              {duration.label}
            </Text>
          </Pressable>
        </View>
      )}
      <Button
        label={t('spot.report')}
        variant="ghost"
        size="sm"
        accessibilityHint={t('spot.reportHint')}
        onPress={() => {
          if (!reporting && !requireAccount()) return;
          setSent(false);
          setReporting((v) => !v);
        }}
      />
    </View>
  );
}
