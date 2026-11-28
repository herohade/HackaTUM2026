import { FlatList, Pressable, Text, View } from 'react-native';

import type { CourtMapProps } from '@/components/court-map';
import { courtDetails, courtTitle } from '@/features/courts/format';
import { distanceMeters } from '@/features/courts/osm';
import { SPORTS } from '@/features/courts/sports';
import { space, type, useTokens } from '@/theme/tokens';

export type { CourtMapProps };

const CENTER = { lat: 48.1374, lon: 11.5755 };

/** react-native-maps has no web support; on web we show the nearest courts as a list. */
export function CourtMap({ courts, liveCounts, access, onSelect, userLocation }: CourtMapProps) {
  const t = useTokens();
  const from = userLocation ?? CENTER;
  // Every court, not just the nearest few: FlatList only renders what's on screen.
  const nearest = courts
    .filter((c) => access.get(c.id) !== 'private')
    .map((court) => ({ court, meters: distanceMeters(from.lat, from.lon, court.lat, court.lon) }))
    .sort(
      (a, b) =>
        // Busy courts first (the web version of the map's heat), then nearest.
        (liveCounts.get(b.court.id) ?? 0) - (liveCounts.get(a.court.id) ?? 0) || a.meters - b.meters,
    )
    .map(({ court }) => court);

  return (
    <FlatList
      data={nearest}
      keyExtractor={(c) => c.id}
      contentContainerStyle={{ paddingTop: 120, paddingHorizontal: space.lg, gap: space.sm }}
      ListHeaderComponent={
        <Text style={[type.small, { color: t.muted, marginBottom: space.sm }]}>
          The map runs on phones. On web you get all {nearest.length} courts, nearest first.
        </Text>
      }
      renderItem={({ item }) => {
        const live = liveCounts.get(item.id) ?? 0;
        return (
          <Pressable onPress={() => onSelect(item)} style={{ backgroundColor: t.card, borderRadius: 16, padding: space.lg }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={[type.label, { color: t.text }]}>
                {SPORTS[item.sport].emoji} {courtTitle(item)}
              </Text>
              {live > 0 && <Text style={[type.small, { color: t.text, fontWeight: '800' }]}>{live} here now</Text>}
            </View>
            <Text style={[type.small, { color: t.muted }]}>{courtDetails(item, from)}</Text>
          </Pressable>
        );
      }}
    />
  );
}
