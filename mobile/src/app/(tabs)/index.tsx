import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CourtMap } from '@/components/court-map';
import { tap } from '@/components/ui';
import { useAccessByCourt, useLiveCounts, useMyCommunities } from '@/features/community/store';
import { courtTitle, formatDistance } from '@/features/courts/format';
import { distanceMeters, type Court, type Sport } from '@/features/courts/osm';
import { SPORT_ORDER, SPORTS } from '@/features/courts/sports';
import { useCourts } from '@/features/courts/use-courts';
import { useUserLocation } from '@/features/location/use-location';
import { radius, space, type, useTokens } from '@/theme/tokens';

/** Empty set = all sports. */
function filterLabel(sports: Set<Sport>, mineOnly: boolean) {
  const sportPart =
    sports.size === 0
      ? mineOnly
        ? ''
        : 'All sports'
      : sports.size === 1
        ? `${SPORTS[[...sports][0]].emoji} ${SPORTS[[...sports][0]].label}`
        : `${sports.size} sports`;
  return [mineOnly ? 'My courts' : '', sportPart].filter(Boolean).join(', ');
}

export default function CourtsScreen() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const { data: courts = [] } = useCourts();
  const liveCounts = useLiveCounts();
  const access = useAccessByCourt(courts);
  const joined = useMyCommunities();
  const location = useUserLocation();
  const [sports, setSports] = useState<Set<Sport>>(() => new Set());
  const [mineOnly, setMineOnly] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [liveOpen, setLiveOpen] = useState(false);
  const [recenterKey, setRecenterKey] = useState(0);

  const filtered = sports.size > 0 || mineOnly;
  const shown = useMemo(
    () => courts.filter((c) => (sports.size === 0 || sports.has(c.sport)) && (!mineOnly || joined.has(c.id))),
    [courts, sports, mineOnly, joined],
  );
  const toggleSport = (s: Sport) =>
    setSports((prev) => {
      const next = new Set(prev);
      if (next.has(s)) next.delete(s);
      else next.add(s);
      return next;
    });
  const countBySport = useMemo(() => {
    const m = new Map<Sport, number>();
    for (const c of courts) m.set(c.sport, (m.get(c.sport) ?? 0) + 1);
    return m;
  }, [courts]);

  // Where people are playing right now (respects the sport filter): busiest first, then nearest.
  const liveCourts = useMemo(() => {
    const from = location ?? { lat: 48.1374, lon: 11.5755 };
    return shown
      .filter((c) => (liveCounts.get(c.id) ?? 0) > 0)
      .map((c) => ({ court: c, people: liveCounts.get(c.id) ?? 0, distance: distanceMeters(from.lat, from.lon, c.lat, c.lon) }))
      .sort((a, b) => b.people - a.people || a.distance - b.distance);
  }, [shown, liveCounts, location]);
  const playingNow = liveCourts.reduce((sum, l) => sum + l.people, 0);

  const openCourt = (court: Court) => router.push({ pathname: '/court/[id]', params: { id: court.id } });
  const floating = { boxShadow: '0 4px 12px rgba(20, 24, 28, 0.16)' };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <CourtMap
        courts={shown}
        liveCounts={liveCounts}
        access={access}
        joined={joined}
        userLocation={location}
        recenterKey={recenterKey}
        onSelect={openCourt}
      />

      {/* One filter button instead of a row of chips */}
      <View style={{ position: 'absolute', top: insets.top + space.sm, left: space.lg, gap: space.sm }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Filter: ${filterLabel(sports, mineOnly)}`}
          onPress={() => {
            tap();
            setLiveOpen(false);
            setMenuOpen((o) => !o);
          }}
          style={{
            alignSelf: 'flex-start',
            backgroundColor: filtered ? t.primary : t.card,
            borderRadius: radius.pill,
            paddingVertical: 10,
            paddingHorizontal: space.lg,
            ...floating,
          }}
        >
          <Text style={[type.label, { color: filtered ? t.inverse : t.text }]}>
            {filterLabel(sports, mineOnly)} {menuOpen ? '▴' : '▾'}
          </Text>
        </Pressable>

        {menuOpen && (
          <View style={{ backgroundColor: t.card, borderRadius: radius.md, borderCurve: 'continuous', paddingVertical: space.xs, minWidth: 240, ...floating }}>
            <FilterRow label="All sports" count={courts.length} selected={sports.size === 0} onPress={() => setSports(new Set())} />
            {joined.size > 0 && (
              <FilterRow label="Only my courts" count={joined.size} selected={mineOnly} check onPress={() => setMineOnly((m) => !m)} />
            )}
            <View style={{ height: 1, backgroundColor: t.line, marginVertical: space.xs }} />
            {SPORT_ORDER.map((s) => (
              <FilterRow
                key={s}
                label={`${SPORTS[s].emoji} ${SPORTS[s].label}`}
                count={countBySport.get(s) ?? 0}
                selected={sports.has(s)}
                check
                onPress={() => toggleSport(s)}
              />
            ))}
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                tap();
                setMenuOpen(false);
              }}
              style={{ paddingVertical: space.sm + 2, paddingHorizontal: space.lg, alignItems: 'flex-end' }}
            >
              <Text style={[type.label, { color: t.text, fontWeight: '800' }]}>Done</Text>
            </Pressable>
          </View>
        )}
      </View>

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
          <View style={{ flex: 1, marginRight: space.md, gap: space.sm }}>
            {liveOpen && (
              <View style={{ backgroundColor: t.card, borderRadius: radius.md, borderCurve: 'continuous', paddingVertical: space.xs, ...floating }}>
                <Text style={[type.label, { color: t.muted, paddingHorizontal: space.lg, paddingVertical: space.sm }]}>
                  Where people are playing now
                </Text>
                <ScrollView style={{ maxHeight: 300 }}>
                  {liveCourts.map(({ court, people, distance }) => (
                    <Pressable
                      key={court.id}
                      accessibilityRole="button"
                      onPress={() => {
                        tap();
                        setLiveOpen(false);
                        openCourt(court);
                      }}
                      style={({ pressed }) => ({
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: space.md,
                        paddingVertical: space.sm + 2,
                        paddingHorizontal: space.lg,
                        backgroundColor: pressed ? t.bg : 'transparent',
                      })}
                    >
                      <Text style={{ fontSize: 18 }}>{SPORTS[court.sport].emoji}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={[type.label, { color: t.text }]} numberOfLines={1}>
                          {courtTitle(court)}
                        </Text>
                        <Text style={[type.small, { color: t.muted }]}>{formatDistance(distance)}</Text>
                      </View>
                      <Text style={[type.label, { color: t.text, fontVariant: ['tabular-nums'] }]}>🔥 {people}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            )}
            {/* Opens the list of courts where people are playing right now. */}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: liveOpen }}
              accessibilityHint="Shows where people are playing right now"
              onPress={() => {
                tap();
                setMenuOpen(false);
                setLiveOpen((o) => !o);
              }}
              style={({ pressed }) => ({
                alignSelf: 'flex-start',
                backgroundColor: t.live,
                borderRadius: radius.pill,
                paddingVertical: 10,
                paddingHorizontal: space.lg,
                opacity: pressed ? 0.8 : 1,
                ...floating,
              })}
            >
              <Text style={[type.label, { color: t.onLive, fontVariant: ['tabular-nums'] }]}>
                🔥 {playingNow} playing now {liveOpen ? '▾' : '▴'}
              </Text>
            </Pressable>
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
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: t.card,
              alignItems: 'center',
              justifyContent: 'center',
              ...floating,
            }}
          >
            <Text style={{ fontSize: 18 }}>📍</Text>
          </Pressable>
        )}
      </View>

      <Text style={{ position: 'absolute', right: space.sm, bottom: 2, fontSize: 10, color: t.muted }} pointerEvents="none">
        © OpenStreetMap contributors
      </Text>
    </View>
  );
}

/** One row of the filter menu. `check` rows toggle and show a checkbox. */
function FilterRow(props: { label: string; count: number; selected: boolean; check?: boolean; onPress: () => void }) {
  const t = useTokens();
  return (
    <Pressable
      accessibilityRole={props.check ? 'checkbox' : 'button'}
      accessibilityState={props.check ? { checked: props.selected } : { selected: props.selected }}
      onPress={() => {
        tap();
        props.onPress();
      }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingVertical: space.sm + 2,
        paddingHorizontal: space.lg,
        backgroundColor: pressed ? t.bg : 'transparent',
      })}
    >
      {props.check && (
        <View
          style={{
            width: 20,
            height: 20,
            borderRadius: 6,
            borderWidth: 2,
            borderColor: props.selected ? t.primary : t.line,
            backgroundColor: props.selected ? t.primary : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {props.selected && <Text style={{ color: t.inverse, fontSize: 12, fontWeight: '800' }}>✓</Text>}
        </View>
      )}
      <Text style={[type.label, { color: t.text, flex: 1, fontWeight: props.selected ? '800' : '600' }]}>{props.label}</Text>
      <Text style={[type.small, { color: t.muted, fontVariant: ['tabular-nums'] }]}>{props.count}</Text>
    </Pressable>
  );
}
