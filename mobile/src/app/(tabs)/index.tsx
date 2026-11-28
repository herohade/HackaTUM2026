import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CourtMap } from '@/components/court-map';
import { Chip, tap } from '@/components/ui';
import { useAccessByCourt, useLiveCounts } from '@/features/community/store';
import type { Sport } from '@/features/courts/osm';
import { SPORT_ORDER, SPORTS } from '@/features/courts/sports';
import { useCourts } from '@/features/courts/use-courts';
import { useUserLocation } from '@/features/location/use-location';
import { radius, space, type, useTokens } from '@/theme/tokens';

export default function CourtsScreen() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const { data: courts = [] } = useCourts();
  const liveCounts = useLiveCounts();
  const access = useAccessByCourt(courts);
  const location = useUserLocation();
  const [sport, setSport] = useState<Sport | null>(null);
  const [recenterKey, setRecenterKey] = useState(0);

  const shown = useMemo(() => (sport ? courts.filter((c) => c.sport === sport) : courts), [courts, sport]);
  const playingNow = [...liveCounts.values()].reduce((a, b) => a + b, 0);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <CourtMap
        courts={shown}
        liveCounts={liveCounts}
        access={access}
        userLocation={location}
        recenterKey={recenterKey}
        onSelect={(court) => router.push({ pathname: '/court/[id]', params: { id: court.id } })}
      />

      {/* Sport filter floats over the map */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ position: 'absolute', top: insets.top + space.sm, left: 0, right: 0, flexGrow: 0 }}
        contentContainerStyle={{ paddingHorizontal: space.lg, gap: space.sm }}
      >
        <Chip label="All sports" selected={sport === null} onPress={() => setSport(null)} />
        {SPORT_ORDER.map((s) => (
          <Chip
            key={s}
            label={`${SPORTS[s].emoji} ${SPORTS[s].label}`}
            color={SPORTS[s].color}
            selected={sport === s}
            onPress={() => setSport(sport === s ? null : s)}
          />
        ))}
      </ScrollView>

      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          left: space.lg,
          right: space.lg,
          // iOS native tabs report the tab bar in the bottom inset.
          bottom: (process.env.EXPO_OS === 'ios' ? insets.bottom : 0) + space.lg,
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
        }}
      >
        {playingNow > 0 ? (
          <View
            style={{
              backgroundColor: t.live,
              borderRadius: radius.pill,
              paddingVertical: 10,
              paddingHorizontal: space.lg,
              boxShadow: '0 4px 12px rgba(20, 24, 28, 0.18)',
            }}
          >
            <Text style={[type.label, { color: t.onLive, fontVariant: ['tabular-nums'] }]}>
              {playingNow} {playingNow === 1 ? 'person' : 'people'} playing right now
            </Text>
          </View>
        ) : (
          <View />
        )}
        {location && process.env.EXPO_OS !== 'web' && (
          <Pressable
            accessibilityLabel="Show my location"
            onPress={() => {
              tap();
              setRecenterKey((k) => k + 1);
            }}
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: t.card,
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(20, 24, 28, 0.18)',
            }}
          >
            <Text style={{ fontSize: 20 }}>📍</Text>
          </Pressable>
        )}
      </View>

      <Text
        style={{ position: 'absolute', right: space.sm, bottom: 2, fontSize: 10, color: t.muted }}
        pointerEvents="none"
      >
        © OpenStreetMap contributors
      </Text>
    </View>
  );
}
