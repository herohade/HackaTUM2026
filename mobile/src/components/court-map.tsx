import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import MapView, { Circle, Marker, type MapStyleElement, type Region } from 'react-native-maps';

import { DOT, groupImage, groupLabel, JOINED_DOT, JOINED_PIN, PIN } from '@/components/map-dots';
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

/*
 * Performance notes (zooming used to lag):
 * - Every marker except live courts is a pre-rendered PNG (scripts/make-map-dots.mjs).
 *   The map draws those natively; React views would each be drawn into a bitmap.
 * - Markers are memoized components with stable keys, so a zoom only touches
 *   markers whose data changed. A dot that becomes a bigger pin just swaps its image.
 * - Groups use fixed cells per zoom level, so panning doesn't rebuild them.
 */

const MUNICH: Region = { latitude: 48.1374, longitude: 11.5755, latitudeDelta: 0.06, longitudeDelta: 0.06 };
const MAX_MARKERS = 200;
/** Zoom levels (like web maps: +1 = twice as close). Below this, nearby courts become count bubbles. */
const GROUP_BELOW_ZOOM = 14;
/** From this zoom on, dots become bigger pins. */
const PINS_FROM_ZOOM = 15;
/** Grouping cells per screen width at any zoom. */
const CELLS_ACROSS = 5;
/** Degrees of longitude are shorter than latitude at Munich's latitude (cos 48°). */
const LAT_PER_LON = Math.cos((48.14 * Math.PI) / 180);
/** Load markers a little beyond the screen edge, so a short pan shows no gaps. */
const PAD = 0.6;

/** Heat around live courts: stacked translucent circles, gold → orange → red towards the centre. */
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
  | { kind: 'court'; key: string; court: Court; joined: boolean }
  | { kind: 'live'; key: string; court: Court; live: number }
  | { kind: 'group'; key: string; lat: number; lon: number; count: number };

const zoomOf = (region: Region) => Math.round(Math.log2(360 / Math.max(region.longitudeDelta, 1e-6)));

export function CourtMap({ courts, liveCounts, access, joined, onSelect, userLocation, recenterKey }: CourtMapProps) {
  const map = useRef<MapView>(null);
  const [region, setRegion] = useState<Region>(MUNICH);
  const regionRef = useRef(region);

  useEffect(() => {
    if (recenterKey > 0 && userLocation) {
      map.current?.animateToRegion(
        { latitude: userLocation.lat, longitude: userLocation.lon, latitudeDelta: 0.015, longitudeDelta: 0.015 },
        400,
      );
    }
  }, [recenterKey, userLocation]);

  const onRegionChangeComplete = useCallback((r: Region) => {
    regionRef.current = r;
    setRegion(r);
  }, []);

  /** Tapping a group zooms in on it. Stable, so group markers don't re-render on every zoom. */
  const zoomInto = useCallback((lat: number, lon: number) => {
    const r = regionRef.current;
    map.current?.animateToRegion(
      { latitude: lat, longitude: lon, latitudeDelta: r.latitudeDelta / 3, longitudeDelta: r.longitudeDelta / 3 },
      350,
    );
  }, []);

  const shown = useMemo(() => courts.filter((c) => access.get(c.id) !== 'private'), [courts, access]);
  const zoom = zoomOf(region);
  const big = zoom >= PINS_FROM_ZOOM;

  const items = useMemo(() => {
    const padLat = region.latitudeDelta * PAD;
    const padLon = region.longitudeDelta * PAD;
    const out: Item[] = [];
    const rest: Court[] = [];
    for (const c of shown) {
      if (Math.abs(c.lat - region.latitude) > padLat || Math.abs(c.lon - region.longitude) > padLon) continue;
      const live = liveCounts.get(c.id) ?? 0;
      if (live > 0) out.push({ kind: 'live', key: `l:${c.id}:${live}`, court: c, live });
      else if (joined.has(c.id)) out.push({ kind: 'court', key: `c:${c.id}`, court: c, joined: true });
      else rest.push(c);
    }

    if (zoom >= GROUP_BELOW_ZOOM) {
      for (const c of rest) out.push({ kind: 'court', key: `c:${c.id}`, court: c, joined: false });
    } else {
      // Fixed cells per zoom level (not per viewport): panning keeps the same groups.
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
          out.push({ kind: 'court', key: `c:${cell[0].id}`, court: cell[0], joined: false });
        } else {
          const lat = cell.reduce((s, c) => s + c.lat, 0) / cell.length;
          const lon = cell.reduce((s, c) => s + c.lon, 0) / cell.length;
          out.push({ kind: 'group', key: `g:${key}`, lat, lon, count: cell.length });
        }
      }
    }
    // Live and joined come first, so the cap never drops them.
    return out.slice(0, MAX_MARKERS);
  }, [shown, region, zoom, liveCounts, joined]);

  // Heat is drawn for every live court, even off-screen ones, so it's visible while panning.
  const hot = useMemo(() => shown.filter((c) => (liveCounts.get(c.id) ?? 0) > 0), [shown, liveCounts]);

  return (
    <MapView
      ref={map}
      style={{ flex: 1 }}
      initialRegion={MUNICH}
      onRegionChangeComplete={onRegionChangeComplete}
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
      {hot.map((court) => (
        <Heat key={`heat-${court.id}`} court={court} people={liveCounts.get(court.id) ?? 0} />
      ))}
      {items.map((item) =>
        item.kind === 'group' ? (
          <GroupMarker key={item.key} lat={item.lat} lon={item.lon} count={item.count} onZoom={zoomInto} />
        ) : item.kind === 'live' ? (
          <LiveMarker key={item.key} court={item.court} live={item.live} onSelect={onSelect} />
        ) : (
          <CourtMarker key={item.key} court={item.court} joined={item.joined} big={big} onSelect={onSelect} />
        ),
      )}
    </MapView>
  );
}

/** The common case: a court as a native image. Nothing for React Native to draw. */
const CourtMarker = memo(function CourtMarker(props: { court: Court; joined: boolean; big: boolean; onSelect: (c: Court) => void }) {
  const { court, joined, big, onSelect } = props;
  const images = big ? (joined ? JOINED_PIN : PIN) : joined ? JOINED_DOT : DOT;
  return (
    <Marker
      coordinate={{ latitude: court.lat, longitude: court.lon }}
      image={images[court.sport]}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges={false}
      zIndex={joined ? 20 : 10}
      accessibilityLabel={SPORTS[court.sport].label}
      onPress={() => onSelect(court)}
    />
  );
});

/** Several courts close together, zoomed out: a pre-rendered count bubble. */
const GroupMarker = memo(function GroupMarker(props: { lat: number; lon: number; count: number; onZoom: (lat: number, lon: number) => void }) {
  const { lat, lon, count, onZoom } = props;
  return (
    <Marker
      coordinate={{ latitude: lat, longitude: lon }}
      image={groupImage(count)}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges={false}
      zIndex={5}
      accessibilityLabel={`${groupLabel(count)} courts, zoom in`}
      onPress={() => onZoom(lat, lon)}
    />
  );
});

/**
 * Where people are right now: the one loud thing on the map, and the only
 * marker drawn from a React view (it shows a live count). It tracks view
 * changes until drawn once (Android draws it blank otherwise), then stops.
 */
const LiveMarker = memo(function LiveMarker(props: { court: Court; live: number; onSelect: (c: Court) => void }) {
  const { court, live, onSelect } = props;
  const t = useTokens();
  const [tracking, setTracking] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setTracking(false), 500);
    return () => clearTimeout(id);
  }, []);
  const sport = SPORTS[court.sport];
  const size = pinSize(live);
  return (
    <Marker
      coordinate={{ latitude: court.lat, longitude: court.lon }}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges={tracking}
      zIndex={100 + live}
      onPress={() => onSelect(court)}
    >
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
    </Marker>
  );
});

const Heat = memo(function Heat({ court, people }: { court: Court; people: number }) {
  const r = heatRadius(people);
  return HEAT_RINGS.map((ring, i) => (
    <Circle
      key={i}
      center={{ latitude: court.lat, longitude: court.lon }}
      radius={r * ring.scale}
      fillColor={ring.color}
      strokeWidth={0}
      strokeColor="transparent"
      zIndex={1}
    />
  ));
});
