import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import MapView, { Circle, Marker, type MapStyleElement, type Region } from 'react-native-maps';

import { DOT, JOINED_DOT } from '@/components/map-dots';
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
const MAX_MARKERS = 250;
/** Zoom levels (like web maps: +1 = twice as close). Below GROUP_BELOW, nearby courts become count bubbles. */
const GROUP_BELOW_ZOOM = 14;
/** From this zoom on, dots become sport icons. */
const ICONS_FROM_ZOOM = 15;
/** Grouping cells per screen width at any zoom. */
const CELLS_ACROSS = 6;
/** Degrees of longitude are shorter than latitude at Munich's latitude (cos 48°). */
const LAT_PER_LON = Math.cos((48.14 * Math.PI) / 180);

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
  | { kind: 'court'; key: string; court: Court; live: number; joined: boolean }
  | { kind: 'group'; key: string; lat: number; lon: number; count: number };

const zoomOf = (region: Region) => Math.round(Math.log2(360 / Math.max(region.longitudeDelta, 1e-6)));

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
  const zoom = zoomOf(region);
  const icons = zoom >= ICONS_FROM_ZOOM;

  const items = useMemo(() => {
    const padLat = region.latitudeDelta * 0.75;
    const padLon = region.longitudeDelta * 0.75;
    const out: Item[] = [];
    const rest: Court[] = [];
    for (const c of shown) {
      if (Math.abs(c.lat - region.latitude) > padLat || Math.abs(c.lon - region.longitude) > padLon) continue;
      const live = liveCounts.get(c.id) ?? 0;
      const isJoined = joined.has(c.id);
      if (live > 0 || isJoined) out.push({ kind: 'court', key: `c:${c.id}:${live}:${isJoined}:${icons}`, court: c, live, joined: isJoined });
      else rest.push(c);
    }

    if (zoom >= GROUP_BELOW_ZOOM) {
      for (const c of rest) out.push({ kind: 'court', key: `c:${c.id}:0:false:${icons}`, court: c, live: 0, joined: false });
    } else {
      // Cells are fixed per zoom level (not per viewport), so panning keeps the
      // same groups and markers instead of rebuilding them.
      const cellLon = 360 / 2 ** zoom / CELLS_ACROSS;
      const cellLat = cellLon * LAT_PER_LON;
      const cells = new Map<string, Court[]>();
      for (const c of rest) {
        const key = `${zoom}:${Math.floor(c.lat / cellLat)}:${Math.floor(c.lon / cellLon)}`;
        const cell = cells.get(key);
        if (cell) cell.push(c);
        else cells.set(key, [c]);
      }
      for (const [key, cell] of cells) {
        if (cell.length === 1) {
          out.push({ kind: 'court', key: `c:${cell[0].id}:0:false:false`, court: cell[0], live: 0, joined: false });
        } else {
          const lat = cell.reduce((s, c) => s + c.lat, 0) / cell.length;
          const lon = cell.reduce((s, c) => s + c.lon, 0) / cell.length;
          out.push({ kind: 'group', key: `g:${key}:${cell.length}`, lat, lon, count: cell.length });
        }
      }
    }
    // Live and joined come first, so the cap never drops them.
    return out.slice(0, MAX_MARKERS);
  }, [shown, region, zoom, icons, liveCounts, joined]);

  // Heat is drawn for every live court, even off-screen ones, so it's visible while panning.
  const hot = useMemo(() => shown.filter((c) => (liveCounts.get(c.id) ?? 0) > 0), [shown, liveCounts]);

  const zoomInto = (lat: number, lon: number) =>
    map.current?.animateToRegion(
      { latitude: lat, longitude: lon, latitudeDelta: region.latitudeDelta / 3, longitudeDelta: region.longitudeDelta / 3 },
      350,
    );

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

      {items.map((item) => {
        if (item.kind === 'group') {
          return (
            <ViewMarker key={item.key} lat={item.lat} lon={item.lon} zIndex={5} onPress={() => zoomInto(item.lat, item.lon)}>
              <GroupBubble count={item.count} />
            </ViewMarker>
          );
        }
        const { court, live } = item;
        if (live > 0) {
          return (
            <ViewMarker key={item.key} lat={court.lat} lon={court.lon} zIndex={100 + live} onPress={() => onSelect(court)}>
              <LivePin court={court} live={live} />
            </ViewMarker>
          );
        }
        if (icons) {
          return (
            <ViewMarker key={item.key} lat={court.lat} lon={court.lon} zIndex={item.joined ? 20 : 10} onPress={() => onSelect(court)}>
              <IconPin court={court} joined={item.joined} />
            </ViewMarker>
          );
        }
        // The common case: a native image marker. No React view to draw or track.
        return (
          <Marker
            key={item.key}
            coordinate={{ latitude: court.lat, longitude: court.lon }}
            image={item.joined ? JOINED_DOT[court.sport] : DOT[court.sport]}
            anchor={{ x: 0.5, y: 0.5 }}
            tracksViewChanges={false}
            zIndex={item.joined ? 20 : 10}
            onPress={() => onSelect(court)}
          />
        );
      })}
    </MapView>
  );
}

/**
 * A marker drawn from a React view. It has to track view changes until it's
 * drawn once (Android draws it blank otherwise); after that tracking is off,
 * which is what keeps the map smooth. Each marker does this on its own, so
 * a zoom only redraws the markers that actually changed.
 */
function ViewMarker(props: { lat: number; lon: number; zIndex: number; onPress: () => void; children: ReactNode }) {
  const [tracking, setTracking] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setTracking(false), 500);
    return () => clearTimeout(id);
  }, []);
  return (
    <Marker
      coordinate={{ latitude: props.lat, longitude: props.lon }}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges={tracking}
      zIndex={props.zIndex}
      onPress={props.onPress}
    >
      {props.children}
    </Marker>
  );
}

/** Zoomed in: the sport icon instead of a dot. */
function IconPin({ court, joined }: { court: Court; joined: boolean }) {
  const sport = SPORTS[court.sport];
  return (
    <View style={{ padding: 4 }}>
      <View
        style={{
          width: 30,
          height: 30,
          borderRadius: 15,
          backgroundColor: sport.color,
          borderWidth: joined ? 3 : 2,
          borderColor: joined ? '#14181C' : '#FFFFFF',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ fontSize: 14 }}>{sport.emoji}</Text>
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

/**
 * Several courts close together, zoomed out. Always white with dark text (not
 * the app theme): it sits on the map, which can be light or dark either way.
 */
function GroupBubble({ count }: { count: number }) {
  const size = Math.min(26 + Math.log2(count) * 4, 44);
  return (
    <View style={{ padding: 4 }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: '#FFFFFF',
          borderWidth: 1,
          borderColor: 'rgba(20, 24, 28, 0.15)',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 1px 4px rgba(0, 0, 0, 0.25)',
        }}
      >
        <Text style={{ fontSize: 12, fontWeight: '700', color: '#14181C', fontVariant: ['tabular-nums'] }}>{count}</Text>
      </View>
    </View>
  );
}
