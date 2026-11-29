import { useMemo } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';

import type { CourtMapProps } from '@/components/court-map';
import { Icon } from '@/components/icon';
import { SpotPin } from '@/components/map-location-empty/map-pins';
import { Pill } from '@/components/pill';
import { MAX_CONTENT_WIDTH } from '@/components/screen';
import { tap } from '@/components/tap';
import { courtTitle } from '@/features/courts/format';
import { hereNowLabel, spotDetails, spotPinLabel } from '@/features/courts/map-spots';
import { MUNICH_CENTER, sortLiveThenNearest } from '@/features/courts/nearby';
import type { Court } from '@/features/courts/osm';
import { districtById, type DistrictId } from '@/features/districts/districts';
import { useT } from '@/features/i18n';
import { colors, radius, shadow, space, type } from '@/theme/tokens';

/**
 * The Map tab without a map (web, or an Android build without a Google Maps
 * key; see features/courts/map-support.ts): every spot as a list (FlatList
 * renders only what's on screen), people here now first, then nearest. Same
 * props as the map; flying (`focus`) has no meaning here.
 */
export function CourtList({ courts, liveCounts, holders, selectedId, onSelect, userLocation, chrome, sheetHeight }: CourtMapProps) {
  const t = useT();
  const from = userLocation ?? MUNICH_CENTER;
  const sorted = useMemo(() => sortLiveThenNearest(courts, liveCounts, from), [courts, liveCounts, from]);

  return (
    <FlatList
      data={sorted}
      keyExtractor={(c) => c.id}
      extraData={selectedId}
      style={{ flex: 1, backgroundColor: colors.mapBg }}
      contentContainerStyle={{
        paddingTop: chrome.top + space.md,
        paddingBottom: chrome.bottom + sheetHeight + space.xl,
        paddingHorizontal: space.gutter,
        gap: space.snug,
        width: '100%',
        maxWidth: MAX_CONTENT_WIDTH,
        alignSelf: 'center',
      }}
      ListHeaderComponent={
        <Text style={[type.caption, { color: colors.muted }]}>
          {process.env.EXPO_OS === 'web' ? `${t('map.webOnly')} ` : ''}
          {t('map.allSpots', { count: sorted.length })}
        </Text>
      }
      renderItem={({ item }) => (
        <SpotRow
          court={item}
          live={liveCounts.get(item.id) ?? 0}
          district={holders.get(item.id)?.district}
          selected={item.id === selectedId}
          details={spotDetails(item, userLocation)}
          onPress={() => onSelect(item)}
        />
      )}
    />
  );
}

type RowProps = {
  court: Court;
  live: number;
  district: DistrictId | undefined;
  selected: boolean;
  details: string;
  onPress: () => void;
};

function SpotRow({ court, live, district, selected, details, onPress }: RowProps) {
  const heldBy = district === undefined ? undefined : districtById(district).name;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spotPinLabel(court, live, heldBy)}
      accessibilityHint={details}
      aria-selected={selected}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({
        minHeight: 72,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingHorizontal: space.cozy,
        paddingVertical: space.snug,
        borderRadius: radius.lg,
        borderCurve: 'continuous',
        backgroundColor: colors.card,
        borderWidth: 2,
        borderColor: selected ? colors.primary : colors.card,
        boxShadow: shadow.card,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View aria-hidden>
        <SpotPin live={live} district={district} selected={false} />
      </View>
      <View style={{ flex: 1, gap: space.xxs }}>
        <Text style={[type.label, { color: colors.text }]} numberOfLines={1}>
          {courtTitle(court)}
        </Text>
        <Text style={[type.caption, { color: colors.muted }]} numberOfLines={2}>
          {details}
        </Text>
      </View>
      {live > 0 ? <Pill label={hereNowLabel(live)} tone="live" round /> : null}
      <View style={{ transform: [{ rotate: '180deg' }] }}>
        <Icon name="back" size={18} color={colors.muted} />
      </View>
    </Pressable>
  );
}
