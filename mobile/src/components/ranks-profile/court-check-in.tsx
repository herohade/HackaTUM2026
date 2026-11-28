import { useState } from 'react';
import { Text, View } from 'react-native';

import { Avatars } from '@/components/avatar';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { CheckInRefusalNotice } from '@/components/check-in-refusal';
import { Chip } from '@/components/chip';
import { LiveDot } from '@/components/live-dot';
import { useCheckIn } from '@/components/use-check-in';
import { CHECK_IN_DURATIONS, DEFAULT_CHECK_IN_MINUTES } from '@/features/community/check-in';
import { checkOut, useCourtCommunity, useMyCheckIn } from '@/features/community/store';
import { formatTime } from '@/features/courts/format';
import type { Court } from '@/features/courts/osm';
import type { CheckInRefusal } from '@/features/games/check-in-flow';
import { requestLocation } from '@/features/location/use-location';
import { colors, radius, space, type } from '@/theme/tokens';

/**
 * Who's here now, and checking in (or leaving) at this court. Checking in
 * finds a buddy like everywhere else; this page is a full page now (#12), so the
 * next screen (the request or "Nobody here yet") goes on top and back returns here.
 */
export function CourtCheckIn({ court }: { court: Court }) {
  const { hereNow } = useCourtCommunity(court.id);
  const myCheckIn = useMyCheckIn();
  const { checkIn, checkInAnyway } = useCheckIn({ navigate: 'push' });
  const [minutes, setMinutes] = useState<number>(DEFAULT_CHECK_IN_MINUTES);
  const [refusal, setRefusal] = useState<CheckInRefusal | null>(null);
  const imHere = myCheckIn?.courtId === court.id;

  return (
    <Card elevation="high" style={{ gap: space.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1 }}>
          {hereNow.length > 0 ? <LiveDot /> : null}
          <Text style={[type.section, { color: colors.text, flexShrink: 1 }]}>{hereLine(hereNow.length)}</Text>
        </View>
        {hereNow.length > 0 ? <Avatars users={hereNow.map((c) => c.user)} size={32} /> : null}
      </View>

      {imHere ? (
        <View style={{ backgroundColor: colors.liveSoft, borderRadius: radius.lg, padding: space.md, gap: space.md }}>
          <Text style={[type.label, { color: colors.onLiveSoft }]}>You&apos;re checked in until {formatTime(myCheckIn.until)}.</Text>
          <Button label="Leave court" variant="outline" size="sm" onPress={checkOut} />
        </View>
      ) : (
        <View style={{ gap: space.md }}>
          <Text style={[type.caption, { color: colors.body }]}>
            {myCheckIn
              ? 'Checking in here ends your other check-in.'
              : 'Check in so others know the court is in use and can come join.'}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {CHECK_IN_DURATIONS.map((d) => (
              <Chip key={d.minutes} label={d.label} selected={minutes === d.minutes} onPress={() => setMinutes(d.minutes)} />
            ))}
          </View>
          <Button label="Check in and find a buddy" icon="pin" onPress={() => setRefusal(checkIn(court, minutes))} />
          {refusal ? (
            <CheckInRefusalNotice
              refusal={refusal}
              onCheckInAnyway={() => setRefusal(checkInAnyway(court, minutes))}
              onTurnOnLocation={turnOnLocation}
            />
          ) : null}
        </View>
      )}
    </Card>
  );
}

function hereLine(count: number): string {
  if (count === 0) return 'Nobody here right now';
  return `${count} ${count === 1 ? 'person' : 'people'} here now`;
}

function turnOnLocation() {
  // Opening Settings can fail (no Settings app on some platforms); the user can still turn it on by hand.
  requestLocation().catch((e) => console.warn('Could not ask for location:', e));
}
