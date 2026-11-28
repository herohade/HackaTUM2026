import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import MapView, { Circle, Marker, type MapStyleElement, type Region } from 'react-native-maps';
import Supercluster from 'supercluster';

import { DOT, GROUP, GROUP_LABELS, JOINED_DOT, JOINED_PIN, PIN } from '@/components/map-images';
import type { Access } from '@/features/community/facts';
import type { Court, Sport } from '@/features/courts/osm';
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
 * - Clustering is supercluster (open source, from Mapbox): a spatial index
 *   built once per data change; each zoom/pan is a ~1 ms lookup.
 */

const MUNICH: Region = { latitude: 48.1374, longitude: 11.5755, latitudeDelta: 0.06, longitudeDelta: 0.06 };
const MAX_MARKERS = 200;
/** Web-map zoom levels (+1 = twice as close). Above this, every court is shown on its own. */
const CLUSTER_MAX_ZOOM = 15;
/** From this zoom on, dots become bigger pins. */
const PINS_FROM_ZOOM = 16;
/** Courts closer than this many screen points are clustered. */
const CLUSTER_RADIUS = 48;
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
  | { kind: 'group'; key: string; id: number; lat: number; lon: number; count: number; sport: Sport };

/** Per cluster: how many courts of each sport, to colour it by the most common one. */
type SportCounts = Partial<Record<Sport, number>>;

/** Web-map zoom for a region (256 pt tiles), which is what supercluster works in. */
const zoomOf = (region: Region, width: number) =>
  Math.log2((360 * (width / 256)) / Math.max(region.longitudeDelta, 1e-9));
/** And back: the longitude span that shows `zoom` at this screen width. */
const deltaFor = (zoom: number, width: number) => (360 * (width / 256)) / 2 ** zoom;

function topSport(counts: SportCounts): Sport {
  let best: Sport = 'table_tennis';
  let n = -1;
  for (const [sport, c] of Object.entries(counts) as [Sport, number][]) if (c > n) [best, n] = [sport, c];
  return best;
}

/** Bubble for a cluster: exact up to 9, then 10+, 25+, 50+, 100+, 250+. */
function groupIndex(count: number) {
  if (count < 10) return Math.max(2, count) - 2;
  const steps = [250, 100, 50, 25, 10];
  return GROUP_LABELS.indexOf(`${steps.find((s) => count >= s)}+` as (typeof GROUP_LABELS)[number]);
}

export function CourtMap({ courts, liveCounts, access, joined, onSelect, userLocation, recenterKey }: CourtMapProps) {
  const map = useRef<MapView>(null);
  const { width } = useWindowDimensions();
  const [region, setRegion] = useState<Region>(MUNICH);

  useEffect(() => {
    if (recenterKey > 0 && userLocation) {
      map.current?.animateToRegion(
        { latitude: userLocation.lat, longitude: userLocation.lon, latitudeDelta: 0.015, longitudeDelta: 0.015 },
        400,
      );
    }
  }, [recenterKey, userLocation]);

  const onRegionChangeComplete = useCallback((r: Region) => setRegion(r), []);

  const shown = useMemo(() => courts.filter((c) => access.get(c.id) !== 'private'), [courts, access]);
  const byId = useMemo(() => new Map(shown.map((c) => [c.id, c])), [shown]);

  // Live and joined courts always stand alone; everything else goes into the cluster index.
  const index = useMemo(() => {
    const sc = new Supercluster<{ id: string; sport: Sport }, SportCounts>({
      radius: CLUSTER_RADIUS,
      extent: 256,
      maxZoom: CLUSTER_MAX_ZOOM,
      map: (p) => ({ [p.sport]: 1 }),
      reduce: (acc, p) => {
        for (const [sport, n] of Object.entries(p) as [Sport, number][]) acc[sport] = (acc[sport] ?? 0) + n;
      },
    });
    sc.load(
      shown
        .filter((c) => !liveCounts.get(c.id) && !joined.has(c.id))
        .map((c) => ({
          type: 'Feature' as const,
          geometry: { type: 'Point' as const, coordinates: [c.lon, c.lat] },
          properties: { id: c.id, sport: c.sport },
        })),
    );
    return sc;
  }, [shown, liveCounts, joined]);

  /** Tapping a cluster zooms in just far enough to split it. Stable, so cluster markers don't re-render. */
  const expand = useCallback(
    (clusterId: number, lat: number, lon: number) => {
      const zoom = Math.min(index.getClusterExpansionZoom(clusterId), CLUSTER_MAX_ZOOM + 1);
      const delta = deltaFor(zoom, width);
      map.current?.animateToRegion({ latitude: lat, longitude: lon, latitudeDelta: delta, longitudeDelta: delta }, 350);
    },
    [index, width],
  );

  const zoom = zoomOf(region, width);
  const big = zoom >= PINS_FROM_ZOOM;

  const items = useMemo(() => {
    const padLat = region.latitudeDelta * PAD;
    const padLon = region.longitudeDelta * PAD;
    const out: Item[] = [];
    // Live and joined first, so the cap never drops them.
    for (const c of shown) {
      if (Math.abs(c.lat - region.latitude) > padLat || Math.abs(c.lon - region.longitude) > padLon) continue;
      const live = liveCounts.get(c.id) ?? 0;
      if (live > 0) out.push({ kind: 'live', key: `l:${c.id}:${live}`, court: c, live });
      else if (joined.has(c.id)) out.push({ kind: 'court', key: `c:${c.id}`, court: c, joined: true });
    }
    const bbox: [number, number, number, number] = [
      region.longitude - padLon,
      region.latitude - padLat,
      region.longitude + padLon,
      region.latitude + padLat,
    ];
    for (const f of index.getClusters(bbox, Math.floor(zoom))) {
      const [lon, lat] = f.geometry.coordinates;
      const p = f.properties;
      if ('cluster' in p && p.cluster) {
        out.push({ kind: 'group', key: `k:${p.cluster_id}`, id: p.cluster_id, lat, lon, count: p.point_count, sport: topSport(p) });
      } else {
        const court = byId.get((p as { id: string }).id);
        if (court) out.push({ kind: 'court', key: `c:${court.id}`, court, joined: false });
      }
    }
    return out.slice(0, MAX_MARKERS);
  }, [shown, byId, index, region, zoom, liveCounts, joined]);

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
          <GroupMarker key={item.key} id={item.id} lat={item.lat} lon={item.lon} count={item.count} sport={item.sport} onExpand={expand} />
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

/** Several courts close together: a pre-rendered bubble in the colour of the most common sport. */
const GroupMarker = memo(function GroupMarker(props: {
  id: number;
  lat: number;
  lon: number;
  count: number;
  sport: Sport;
  onExpand: (id: number, lat: number, lon: number) => void;
}) {
  const { id, lat, lon, count, sport, onExpand } = props;
  const i = groupIndex(count);
  return (
    <Marker
      coordinate={{ latitude: lat, longitude: lon }}
      image={GROUP[sport][i]}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges={false}
      zIndex={5}
      accessibilityLabel={`${GROUP_LABELS[i]} courts, mostly ${SPORTS[sport].label}. Zoom in`}
      onPress={() => onExpand(id, lat, lon)}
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
