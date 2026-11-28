import { useEffect, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import MapView, { Circle, Marker, type MapStyleElement, type Region } from 'react-native-maps';

import type { Access } from '@/features/community/facts';
import type { Court } from '@/features/courts/osm';
import { SPORTS } from '@/features/courts/sports';
import type { LatLon } from '@/features/location/use-location';
import { useTokens } from '@/theme/tokens';

export type CourtMapProps = {
  courts: Court[];
  liveCounts: Map<string, number>;
  /** What people voted (or OSM says) about access; private courts are hidden. */
  access: Map<string, Access>;
  /** Courts you've joined: always shown, never grouped. */
  joined: Set<string>;
  onSelect: (court: Court) => void;
  userLocation: LatLon | null;
  /** Bump to fly the map to the user's location. */
  recenterKey: number;
};

const MUNICH: Region = { latitude: 48.1374, longitude: 11.5755, latitudeDelta: 0.06, longitudeDelta: 0.06 };
const MAX_MARKERS = 200;
/** Zoomed out further than this, nearby courts are grouped into count bubbles. */
const GROUP_ABOVE_DELTA = 0.025;
/** Zoomed in closer than this, plain dots become sport icons. */
const ICONS_BELOW_DELTA = 0.012;

/**
 * Heat around courts where people are checked in: stacked translucent circles,
 * gold → orange → red towards the centre. Sized in metres, so busy spots stay
 * visible when you zoom out over the whole city.
 */
const HEAT_RINGS = [
  { scale: 1, color: 'rgba(242, 183, 5, 0.16)' },
  { scale: 0.62, color: 'rgba(245, 130, 20, 0.2)' },
  { scale: 0.32, color: 'rgba(230, 60, 30, 0.26)' },
];
const heatRadius = (people: number) => Math.min(120 + 70 * people, 600);
/** Live pins grow with the number of people there, up to 6. */
const pinSize = (people: number) => 34 + Math.min(people, 6) * 6;

/** Android (Google Maps): hide shops, transit and road icons; keep parks, where most courts are. */
const QUIET_MAP: MapStyleElement[] = [
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ visibility: 'on' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
];

type Item =
  | { kind: 'court'; court: Court; live: number; joined: boolean }
  | { kind: 'group'; id: string; lat: number; lon: number; count: number };

export function CourtMap({ courts, liveCounts, access, joined, onSelect, userLocation, recenterKey }: CourtMapProps) {
  const map = useRef<MapView>(null);
  const [region, setRegion] = useState<Region>(MUNICH);

  useEffect(() => {
    if (recenterKey > 0 && userLocation) {
      map.current?.animateToRegion(
        { latitude: userLocation.lat, longitude: userLocation.lon, latitudeDelta: 0.015, longitudeDelta: 0.015 },
        400,
      );
    }
  }, [recenterKey, userLocation]);

  const shown = useMemo(() => courts.filter((c) => access.get(c.id) !== 'private'), [courts, access]);

  const items = useMemo(() => {
    const padLat = region.latitudeDelta * 0.6;
    const padLon = region.longitudeDelta * 0.6;
    const inView = shown.filter(
      (c) => Math.abs(c.lat - region.latitude) < padLat && Math.abs(c.lon - region.longitude) < padLon,
    );

    const out: Item[] = [];
    const rest: Court[] = [];
    for (const c of inView) {
      const live = liveCounts.get(c.id) ?? 0;
      if (live > 0 || joined.has(c.id)) out.push({ kind: 'court', court: c, live, joined: joined.has(c.id) });
      else rest.push(c);
    }

    if (region.latitudeDelta <= GROUP_ABOVE_DELTA) {
      for (const c of rest) out.push({ kind: 'court', court: c, live: 0, joined: false });
    } else {
      // Fixed grid in map space: cells don't jump around while panning.
      const cellLat = region.latitudeDelta / 9;
      const cellLon = region.longitudeDelta / 6;
      const cells = new Map<string, Court[]>();
      for (const c of rest) {
        const key = `${Math.floor(c.lat / cellLat)}:${Math.floor(c.lon / cellLon)}`;
        const cell = cells.get(key);
        if (cell) cell.push(c);
        else cells.set(key, [c]);
      }
      for (const [key, cell] of cells) {
        if (cell.length === 1) {
          out.push({ kind: 'court', court: cell[0], live: 0, joined: false });
        } else {
          const lat = cell.reduce((s, c) => s + c.lat, 0) / cell.length;
          const lon = cell.reduce((s, c) => s + c.lon, 0) / cell.length;
          out.push({ kind: 'group', id: key, lat, lon, count: cell.length });
        }
      }
    }
    // Live and joined first, so the cap never drops them.
    return out.slice(0, MAX_MARKERS);
  }, [shown, region, liveCounts, joined]);

  // Heat is drawn for every live court, even off-screen ones, so it's visible while panning.
  const hot = useMemo(() => shown.filter((c) => (liveCounts.get(c.id) ?? 0) > 0), [shown, liveCounts]);

  // Custom marker views must draw once with tracking on, otherwise Android
  // may render them blank. Track for a moment after each change, then stop.
  const [settled, setSettled] = useState<Item[] | null>(null);
  const tracking = settled !== items;
  useEffect(() => {
    const id = setTimeout(() => setSettled(items), 800);
    return () => clearTimeout(id);
  }, [items]);

  const icons = region.latitudeDelta < ICONS_BELOW_DELTA;

  return (
    <MapView
      ref={map}
      style={{ flex: 1 }}
      initialRegion={MUNICH}
      onRegionChangeComplete={setRegion}
      mapType={process.env.EXPO_OS === 'ios' ? 'mutedStandard' : 'standard'}
      customMapStyle={QUIET_MAP}
      showsUserLocation
      showsMyLocationButton={false}
      showsPointsOfInterests={false}
      showsBuildings={false}
      showsIndoors={false}
      showsCompass={false}
      showsTraffic={false}
      pitchEnabled={false}
      toolbarEnabled={false}
    >
      {hot.flatMap((court) => {
        const r = heatRadius(liveCounts.get(court.id) ?? 0);
        return HEAT_RINGS.map((ring, i) => (
          <Circle
            key={`heat-${court.id}-${i}`}
            center={{ latitude: court.lat, longitude: court.lon }}
            radius={r * ring.scale}
            fillColor={ring.color}
            strokeWidth={0}
            strokeColor="transparent"
            zIndex={1}
          />
        ));
      })}

      {items.map((item) =>
        item.kind === 'group' ? (
          <Marker
            key={`g-${item.id}-${item.count}`}
            coordinate={{ latitude: item.lat, longitude: item.lon }}
            tracksViewChanges={tracking}
            anchor={{ x: 0.5, y: 0.5 }}
            zIndex={5}
            onPress={() =>
              map.current?.animateToRegion(
                {
                  latitude: item.lat,
                  longitude: item.lon,
                  latitudeDelta: region.latitudeDelta / 3,
                  longitudeDelta: region.longitudeDelta / 3,
                },
                350,
              )
            }
          >
            <GroupBubble count={item.count} />
          </Marker>
        ) : (
          <Marker
            key={`${item.court.id}:${item.live}:${item.joined}:${icons}`}
            coordinate={{ latitude: item.court.lat, longitude: item.court.lon }}
            onPress={() => onSelect(item.court)}
            tracksViewChanges={tracking}
            anchor={{ x: 0.5, y: 0.5 }}
            zIndex={item.live > 0 ? 100 + item.live : item.joined ? 20 : 10}
          >
            {item.live > 0 ? (
              <LivePin court={item.court} live={item.live} />
            ) : (
              <CourtDot court={item.court} joined={item.joined} icon={icons} />
            )}
          </Marker>
        ),
      )}
    </MapView>
  );
}

/** A quiet court: a small dot in its sport colour, or a sport icon when zoomed in. */
function CourtDot({ court, joined, icon }: { court: Court; joined: boolean; icon: boolean }) {
  const t = useTokens();
  const sport = SPORTS[court.sport];
  const size = icon ? 28 : joined ? 16 : 12;
  return (
    <View style={{ padding: 4 }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: sport.color,
          borderWidth: joined ? 3 : 2,
          borderColor: joined ? t.primary : '#FFFFFF',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {icon && <Text style={{ fontSize: 13 }}>{sport.emoji}</Text>}
      </View>
    </View>
  );
}

/** Where people are right now: the one loud thing on the map. */
function LivePin({ court, live }: { court: Court; live: number }) {
  const t = useTokens();
  const sport = SPORTS[court.sport];
  const size = pinSize(live);
  return (
    <View style={{ padding: 6 }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: sport.color,
          borderWidth: 3,
          borderColor: t.live,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ fontSize: Math.round(size * 0.47) }}>{sport.emoji}</Text>
      </View>
      <View
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          minWidth: 22,
          height: 22,
          paddingHorizontal: 5,
          borderRadius: 11,
          backgroundColor: t.live,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ fontSize: 13, fontWeight: '800', color: t.onLive }}>{live}</Text>
      </View>
    </View>
  );
}

/** Several courts close together, zoomed out. Neutral, so it doesn't compete with live pins. */
function GroupBubble({ count }: { count: number }) {
  const t = useTokens();
  const size = Math.min(26 + Math.log2(count) * 4, 44);
  return (
    <View style={{ padding: 4 }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: t.card,
          borderWidth: 1,
          borderColor: t.line,
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 1px 4px rgba(20, 24, 28, 0.15)',
        }}
      >
        <Text style={{ fontSize: 12, fontWeight: '700', color: t.text, fontVariant: ['tabular-nums'] }}>{count}</Text>
      </View>
    </View>
  );
}
