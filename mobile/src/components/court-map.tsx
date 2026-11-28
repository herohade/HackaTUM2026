import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import MapView, { Circle, Marker, type MapStyleElement, type Region } from 'react-native-maps';
import Supercluster from 'supercluster';

import { DOT, GROUP, JOINED_DOT, JOINED_PIN, PIN } from '@/components/map-images';
import { HEAT_RINGS, heatRadius, pinAnchor, pinCenterOffset, SpotPin } from '@/components/map-location-empty/map-pins';
import { GROUP_LABELS, groupIndex, topSport, type SportCounts } from '@/features/courts/clusters';
import { spotPinLabel } from '@/features/courts/map-spots';
import type { Court, Sport } from '@/features/courts/osm';
import { SPORTS } from '@/features/courts/sports';
import { districtById, type DistrictId } from '@/features/districts/districts';
import type { Hold } from '@/features/districts/held-by';
import type { LatLon } from '@/features/location/use-location';
import { colors } from '@/theme/tokens';

/** Where to fly: one spot (or you), or a view that fits all the points. */
export type FocusTarget = { kind: 'point'; lat: number; lon: number } | { kind: 'fit'; points: LatLon[] };
/** A new `key` flies again, even to the same place. */
export type MapFocus = FocusTarget & { key: number };

export type CourtMapProps = {
  /** Spots to show, already filtered (no private ones). Each is drawn or clustered. */
  courts: Court[];
  liveCounts: Map<string, number>;
  /** courtId → district holding it this week: the pin's colour. */
  holders: Map<string, Hold>;
  /** Joined spots: never clustered. */
  joined: Set<string>;
  selectedId: string | undefined;
  onSelect: (court: Court) => void;
  /** A tap on the map away from the pins. */
  onDeselect: () => void;
  userLocation: LatLon | null;
  focus: MapFocus | null;
  /** Always covered by floating controls: the search on top, the tab bar at the bottom. */
  chrome: { top: number; bottom: number };
  /** Covered right now above the tab bar (the spot sheet), so flying keeps the target in view. */
  sheetHeight: number;
};

/*
 * Performance notes (zooming used to lag):
 * - Quiet courts, your communities and clusters are pre-rendered PNGs
 *   (scripts/make-map-dots.mjs). The map draws those natively; React views
 *   would each be drawn into a bitmap.
 * - Only spots with something to say are React views (the design's pins):
 *   people there now, a district holding it, or the one you selected. Few at a time.
 * - Markers are memoized components with stable keys, so a zoom only touches
 *   markers whose data changed. A dot that becomes a bigger pin just swaps its image.
 * - Clustering is supercluster (open source, from Mapbox): a spatial index
 *   built once per data change; each zoom/pan is a ~1 ms lookup.
 */

const MUNICH: Region = { latitude: 48.1374, longitude: 11.5755, latitudeDelta: 0.06, longitudeDelta: 0.06 };
/** Safety cap; clustering keeps the real number far below it. Design pins come first, so it never drops them. */
const MAX_MARKERS = 200;
/** Web-map zoom levels (+1 = twice as close). Above this, every court is shown on its own. */
const CLUSTER_MAX_ZOOM = 15;
/** From this zoom on, dots become bigger pins. */
const PINS_FROM_ZOOM = 16;
/** Courts closer than this many screen points are clustered. */
const CLUSTER_RADIUS = 48;
/** Load markers a little beyond the screen edge, so a short pan shows no gaps. */
const PAD = 0.6;
/** Zoom when flying to one point (about a few streets). */
const POINT_DELTA = 0.015;
const FLY_MS = 400;
const CLUSTER_FLY_MS = 350;
const FIT_MARGIN = 48;
/** React-view pins must draw once with tracking on, or Android may render them blank. */
const DRAW_ONCE_MS = 500;

/**
 * Android (Google Maps) in the design's map colours: lavender land, mint parks,
 * blue water, white roads; shops, transit and road icons hidden. Apple Maps on
 * iOS can't be restyled, so it uses its muted style.
 */
const DESIGN_MAP: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: colors.mapBg }] },
  { elementType: 'labels.text.fill', stylers: [{ color: colors.muted }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: colors.mapBg }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ visibility: 'on' }, { color: colors.park }] },
  { featureType: 'poi.park', elementType: 'labels.text.fill', stylers: [{ visibility: 'on' }, { color: colors.parkText }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: colors.road }] },
  { featureType: 'road', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: colors.water }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: colors.waterText }] },
];

type Item =
  /** A native image: a quiet court or one of your communities. */
  | { kind: 'court'; key: string; court: Court; joined: boolean }
  /** The design's pin, a React view: people there, a district holding it, or selected. */
  | { kind: 'spot'; key: string; court: Court; live: number; district: DistrictId | undefined; selected: boolean }
  | { kind: 'group'; key: string; id: number; lat: number; lon: number; count: number; sport: Sport };

/** Web-map zoom for a region (256 pt tiles), which is what supercluster works in. */
const zoomOf = (region: Region, width: number) =>
  Math.log2((360 * (width / 256)) / Math.max(region.longitudeDelta, 1e-9));
/** And back: the longitude span that shows `zoom` at this screen width. */
const deltaFor = (zoom: number, width: number) => (360 * (width / 256)) / 2 ** zoom;

export function CourtMap({
  courts,
  liveCounts,
  holders,
  joined,
  selectedId,
  onSelect,
  onDeselect,
  userLocation,
  focus,
  chrome,
  sheetHeight,
}: CourtMapProps) {
  const map = useRef<MapView>(null);
  const { width } = useWindowDimensions();
  const [region, setRegion] = useState<Region>(MUNICH);
  const [height, setHeight] = useState(0);
  // Read when flying, without re-flying on every pan.
  const view = useRef({ region: MUNICH, height: 0, sheetHeight, chrome });
  useEffect(() => {
    view.current = { region, height, sheetHeight, chrome };
  }, [region, height, sheetHeight, chrome]);

  useEffect(() => {
    if (!focus) return;
    const v = view.current;
    if (focus.kind === 'fit') {
      if (focus.points.length === 0) return;
      map.current?.fitToCoordinates(
        focus.points.map((p) => ({ latitude: p.lat, longitude: p.lon })),
        { edgePadding: { top: FIT_MARGIN, right: FIT_MARGIN, bottom: FIT_MARGIN + v.sheetHeight, left: FIT_MARGIN }, animated: true },
      );
      return;
    }
    const delta = Math.min(v.region.latitudeDelta, POINT_DELTA);
    // Keep the point in the middle of what the sheet leaves visible.
    const visible = v.height - v.chrome.top - v.chrome.bottom;
    const shift = visible > 0 ? (delta * v.sheetHeight) / 2 / visible : 0;
    map.current?.animateToRegion({ latitude: focus.lat - shift, longitude: focus.lon, latitudeDelta: delta, longitudeDelta: delta }, FLY_MS);
  }, [focus]);

  const onRegionChangeComplete = useCallback((r: Region) => setRegion(r), []);

  const byId = useMemo(() => new Map(courts.map((c) => [c.id, c])), [courts]);

  // Spots with people, a holding district or your membership always stand alone; everything else
  // goes into the cluster index. The selected spot stays in the index (so selecting doesn't
  // rebuild it) and is drawn on top as its own pin.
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
      courts
        .filter((c) => !liveCounts.get(c.id) && !joined.has(c.id) && !holders.has(c.id))
        .map((c) => ({
          type: 'Feature' as const,
          geometry: { type: 'Point' as const, coordinates: [c.lon, c.lat] },
          properties: { id: c.id, sport: c.sport },
        })),
    );
    return sc;
  }, [courts, liveCounts, joined, holders]);

  /** Tapping a cluster zooms in just far enough to split it. Stable, so cluster markers don't re-render. */
  const expand = useCallback(
    (clusterId: number, lat: number, lon: number) => {
      const zoom = Math.min(index.getClusterExpansionZoom(clusterId), CLUSTER_MAX_ZOOM + 1);
      const delta = deltaFor(zoom, width);
      map.current?.animateToRegion({ latitude: lat, longitude: lon, latitudeDelta: delta, longitudeDelta: delta }, CLUSTER_FLY_MS);
    },
    [index, width],
  );

  const zoom = zoomOf(region, width);
  const big = zoom >= PINS_FROM_ZOOM;

  const items = useMemo(() => {
    const padLat = region.latitudeDelta * PAD;
    const padLon = region.longitudeDelta * PAD;
    const out: Item[] = [];
    // Design pins and joined courts first, so the cap never drops them.
    for (const c of courts) {
      const selected = c.id === selectedId;
      // The selected spot is drawn even off-screen, so it's there when the map flies to it.
      if (!selected && (Math.abs(c.lat - region.latitude) > padLat || Math.abs(c.lon - region.longitude) > padLon)) continue;
      const live = liveCounts.get(c.id) ?? 0;
      const district = holders.get(c.id)?.district;
      if (live > 0 || district !== undefined || selected) {
        out.push({ kind: 'spot', key: `s:${c.id}:${live}:${district ?? '-'}:${selected ? 'on' : 'off'}`, court: c, live, district, selected });
      } else if (joined.has(c.id)) {
        out.push({ kind: 'court', key: `c:${c.id}`, court: c, joined: true });
      }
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
        if (court && court.id !== selectedId) out.push({ kind: 'court', key: `c:${court.id}`, court, joined: false });
      }
    }
    return out.slice(0, MAX_MARKERS);
  }, [courts, byId, index, region, zoom, liveCounts, holders, joined, selectedId]);

  // Heat for every live spot, even off-screen ones, so it's visible while panning.
  const hot = useMemo(() => courts.filter((c) => (liveCounts.get(c.id) ?? 0) > 0), [courts, liveCounts]);

  return (
    <MapView
      ref={map}
      style={{ flex: 1 }}
      initialRegion={MUNICH}
      onRegionChangeComplete={onRegionChangeComplete}
      onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
      onPress={(e) => {
        if (e.nativeEvent.action !== 'marker-press') onDeselect();
      }}
      mapPadding={{ top: chrome.top, right: 0, bottom: chrome.bottom, left: 0 }}
      mapType={process.env.EXPO_OS === 'ios' ? 'mutedStandard' : 'standard'}
      customMapStyle={DESIGN_MAP}
      showsUserLocation={userLocation !== null}
      showsMyLocationButton={false}
      showsPointsOfInterests={false}
      showsBuildings={false}
      showsIndoors={false}
      showsTraffic={false}
      rotateEnabled={false}
      pitchEnabled={false}
      toolbarEnabled={false}
    >
      {hot.map((court) => (
        <Heat key={`heat-${court.id}`} court={court} people={liveCounts.get(court.id) ?? 0} />
      ))}
      {items.map((item) => {
        if (item.kind === 'group') {
          return (
            <GroupMarker key={item.key} id={item.id} lat={item.lat} lon={item.lon} count={item.count} sport={item.sport} onExpand={expand} />
          );
        }
        if (item.kind === 'spot') {
          return (
            <SpotMarker
              key={item.key}
              court={item.court}
              live={item.live}
              district={item.district}
              selected={item.selected}
              onSelect={onSelect}
            />
          );
        }
        return <CourtMarker key={item.key} court={item.court} joined={item.joined} big={big} onSelect={onSelect} />;
      })}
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
      accessibilityLabel={spotPinLabel(court, 0, undefined)}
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
      accessibilityLabel={`${GROUP_LABELS[i]} spots here, mostly ${SPORTS[sport].label}. Zoom in`}
      onPress={() => onExpand(id, lat, lon)}
    />
  );
});

/**
 * The design's pin (people there, in the holding district's colour): the only
 * markers drawn from React views. They track view changes until drawn once
 * (Android draws them blank otherwise), then stop; the selected pin bobs, so
 * it keeps tracking. A change of count, district or selection gets a new key,
 * so the pin mounts and draws again.
 */
const SpotMarker = memo(function SpotMarker(props: {
  court: Court;
  live: number;
  district: DistrictId | undefined;
  selected: boolean;
  onSelect: (c: Court) => void;
}) {
  const { court, live, district, selected, onSelect } = props;
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setDrawn(true), DRAW_ONCE_MS);
    return () => clearTimeout(id);
  }, []);
  return (
    <Marker
      coordinate={{ latitude: court.lat, longitude: court.lon }}
      anchor={pinAnchor(live, selected)}
      centerOffset={pinCenterOffset(live, selected)}
      tracksViewChanges={selected || !drawn}
      zIndex={selected ? 1000 : live > 0 ? 100 + live : 30}
      accessibilityLabel={spotPinLabel(court, live, district === undefined ? undefined : districtById(district).name)}
      onPress={() => onSelect(court)}
    >
      <SpotPin live={live} district={district} selected={selected} />
    </Marker>
  );
});

/** Heat around a live spot: stacked translucent circles, sized in metres so it shows zoomed out. */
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
