/**
 * The selected spot's card at the bottom of design "3 Map": name, distance and
 * walk, people here now, who holds it, coins for checking in, "Check in and
 * find a buddy" and directions. The name opens the spot's page (regulars,
 * matches, votes, joining), which the design has no screen for.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { CheckInRefusalNotice } from '@/components/check-in-refusal';
import { openDirections } from '@/components/directions';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { useCheckInCoinPreview } from '@/components/map-location-empty/hooks';
import { Pill } from '@/components/pill';
import { SheetCard } from '@/components/sheet-card';
import { useCheckIn } from '@/components/use-check-in';
import { useMyCheckIn } from '@/features/community/store';
import { courtTitle } from '@/features/courts/format';
import { hereNowLabel, spotDetails } from '@/features/courts/map-spots';
import type { Court } from '@/features/courts/osm';
import { districtById, type DistrictId } from '@/features/districts/districts';
import type { CheckInRefusal } from '@/features/games/check-in-flow';
import { useT } from '@/features/i18n';
import type { LatLon } from '@/features/location/use-location';
import { colors, fonts, radius, space, type } from '@/theme/tokens';

type Props = {
  court: Court;
  live: number;
  /** District holding the spot this week. */
  heldBy: DistrictId | undefined;
  from: LatLon | null;
  /** Short message at the bottom of the screen ("Couldn't open a maps app"). */
  onNotify: (message: string) => void;
};

export function SpotSheet({ court, live, heldBy, from, onNotify }: Props) {
  const t = useT();
  const coins = useCheckInCoinPreview(court.id);
  const imHere = useMyCheckIn()?.courtId === court.id;
  const { checkIn, checkInAnyway } = useCheckIn({ navigate: 'push' });
  const [refusal, setRefusal] = useState<CheckInRefusal | null>(null);

  const onCheckIn = () => {
    const next = checkIn(court);
    if (next?.kind === 'turn-on-location') router.push('/location-off');
    setRefusal(next);
  };

  const onDirections = () => {
    openDirections(court).then((opened) => {
      if (!opened) onNotify(t('map.noMapsApp'));
    });
  };

  return (
    // Laid out in the map's bottom column (above the locate button's row), not pinned to the screen.
    <SheetCard>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: space.md }}>
        <Pressable
          accessibilityRole="link"
          accessibilityHint={t('map.sheetHint')}
          onPress={() => router.push({ pathname: '/court/[id]', params: { id: court.id } })}
          style={({ pressed }) => ({ flex: 1, gap: space.xxs, opacity: pressed ? 0.7 : 1 })}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            <Text accessibilityRole="header" style={[type.heading, { color: colors.text, flexShrink: 1 }]} numberOfLines={2}>
              {courtTitle(court)}
            </Text>
            <View style={{ transform: [{ rotate: '180deg' }] }}>
              <Icon name="back" size={16} color={colors.muted} />
            </View>
          </View>
          <Text style={[type.chip, { fontFamily: fonts.bodyBold, color: colors.muted }]}>{spotDetails(court, from)}</Text>
        </Pressable>
        {live > 0 ? <Pill label={hereNowLabel(live)} tone="live" round /> : null}
      </View>

      <SheetPills heldBy={heldBy} imHere={imHere} coins={coins} />

      {refusal ? <CheckInRefusalNotice refusal={refusal} onCheckInAnyway={() => setRefusal(checkInAnyway(court))} /> : null}

      <View style={{ flexDirection: 'row', gap: space.snug }}>
        <Button
          label={imHere ? t('homeSpot.findBuddy') : t('map.checkInFindBuddy')}
          onPress={onCheckIn}
          style={{ flex: 1, borderRadius: radius.lg, paddingHorizontal: space.md }}
        />
        <IconButton icon="directions" accessibilityLabel={t('map.directions')} variant="soft" size={54} iconSize={24} onPress={onDirections} />
      </View>
    </SheetCard>
  );
}

function SheetPills({ heldBy, imHere, coins }: { heldBy: DistrictId | undefined; imHere: boolean; coins: number }) {
  const t = useT();
  const held = heldBy === undefined ? null : <Pill label={t('map.heldBy', { district: districtById(heldBy).short })} />;
  let reward = null;
  if (imHere) reward = <Pill label={t('map.checkedInHere')} tone="live" />;
  else if (coins > 0) reward = <Pill label={t('map.coinsForCheckIn', { count: coins })} tone="orangeSoft" />;
  if (!held && !reward) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {held}
      {reward}
    </View>
  );
}

