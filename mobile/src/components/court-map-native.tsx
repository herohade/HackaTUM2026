import { Camera, type CameraRef, Map as MapLibre, Marker, type StyleSpecification as RNStyleSpecification, type ViewState } from '@maplibre/maplibre-react-native';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, useWindowDimensions, View } from 'react-native';

import type { CourtMapProps } from '@/components/court-map';
import { DOT, GLOW, GROUP, JOINED_DOT, JOINED_PIN, PIN } from '@/components/map-images';
import { SpotPin } from '@/components/map-location-empty/map-pins';
import { fitZoom, GROUP_LABELS, groupIndex } from '@/features/courts/clusters';
import { buildClusterIndex, clamp, CLUSTER_MAX_ZOOM, computeItems, deltaFor, PAD, padBounds, PINS_FROM_ZOOM, zoomForDelta } from '@/features/courts/map-items';
import { MAP_STYLE } from '@/features/courts/map-style';
import { spotPinLabel } from '@/features/courts/map-spots';
import type { Court, Sport } from '@/features/courts/osm';
import { districtById, type DistrictId } from '@/features/districts/districts';
import { sportLabel, t } from '@/features/i18n';
import { colors } from '@/theme/tokens';

/*
 * The real map, drawn with MapLibre (OpenFreeMap's OpenStreetMap vector tiles,
 * styled in the design's colours; no API key anywhere). Loaded lazily from
 * court-map.tsx, only in builds that have the native module (not Expo Go, not
 * web).
 *
 * Markers follow design "3 Map" (design/screens/Map.dc.html): quiet spots are
 * white (a small dot zoomed out, the white "0" pin zoomed in), clusters are
 * white bubbles with the count, and spots with people or a holding district
 * are the coloured pins with the number of people.
 *
 * Performance notes (zooming used to lag):
 * - Quiet courts, your communities, clusters and heat glows are pre-rendered
 *   PNGs (scripts/make-map-dots.mjs) drawn as image views at a fixed screen
 *   size. Only spots with something to say are React views (the design's
 *   pins): people there now, a district holding it, or the one you selected.
 * - Markers are memoized components with stable keys, so a zoom only touches
 *   markers whose data changed. A dot that becomes a bigger pin just swaps
 *   its image.
 * - Clustering is supercluster (open source, from Mapbox): a spatial index
 *   built once per data change; each zoom/pan is a ~1 ms lookup.
 */

const MUNICH_LON = 11.5755;
const MUNICH_LAT = 48.1374;
/** The opening view, as a longitude span; the zoom for it depends on screen width. */
const MUNICH_DELTA = 0.06;
/** Zoom when flying to one point (about a few streets). */
const POINT_DELTA = 0.015;
const FLY_MS = 400;
const CLUSTER_FLY_MS = 450;
/** Opening a cluster never zooms out past the city, nor in past where every court stands alone. */
const CLUSTER_MIN_TARGET_ZOOM = 10;
const CLUSTER_MAX_TARGET_ZOOM = CLUSTER_MAX_ZOOM + 2;
/** Fallback when a cluster can't be measured: zoom in this many times closer on the bubble. */
const FALLBACK_ZOOM_FACTOR = 4;
const FIT_MARGIN = 48;
/** Heat glows exist for 1…6 people (GLOW); more people use the biggest. */
const GLOW_MAX_PEOPLE = GLOW.length;
/** A tap on a pin also reaches the map's onPress; ignore those for this long. */
const PRESS_GUARD_MS = 350;

type Viewport = { lon: number; lat: number; zoom: number; bounds: [number, number, number, number] };

/** The real map; court-map.tsx shows the list instead in builds without the native module. */
export function NativeCourtMap({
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
  const camera = useRef<CameraRef>(null);
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  // The map's real size (it's smaller than the window: status bar, tab bar).
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const width = size?.width || windowWidth;
  const height = size?.height || windowHeight;

  // The opening view: the same span as before, expressed as the zoom this screen width shows it at.
  const initial = useMemo<Viewport>(() => {
    const zoom = zoomForDelta(MUNICH_DELTA, windowWidth);
    const lonDelta = deltaFor(zoom, windowWidth);
    const latDelta = lonDelta * Math.cos((MUNICH_LAT * Math.PI) / 180) * (windowHeight / windowWidth);
    return {
      lon: MUNICH_LON,
      lat: MUNICH_LAT,
      zoom,
      bounds: [MUNICH_LON - lonDelta / 2, MUNICH_LAT - latDelta / 2, MUNICH_LON + lonDelta / 2, MUNICH_LAT + latDelta / 2],
    };
    // Once: the initial camera comes from the same values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [view, setView] = useState<Viewport>(initial);
  // Read when flying, without re-flying on every pan.
  const viewRef = useRef({ view: initial, height, sheetHeight, chrome });
  useEffect(() => {
    viewRef.current = { view, height, sheetHeight, chrome };
  }, [view, height, sheetHeight, chrome]);

  // A tap on a pin also reaches the map's onPress on some platforms; ignore those.
  const pressedAt = useRef(0);
  const notePress = useCallback(() => {
    pressedAt.current = Date.now();
  }, []);

  useEffect(() => {
    if (!focus) return;
    const v = viewRef.current;
    if (focus.kind === 'fit') {
      if (focus.points.length === 0) return;
      let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
      for (const p of focus.points) {
        minLon = Math.min(minLon, p.lon);
        maxLon = Math.max(maxLon, p.lon);
        minLat = Math.min(minLat, p.lat);
        maxLat = Math.max(maxLat, p.lat);
      }
      camera.current?.fitBounds([minLon, minLat, maxLon, maxLat], {
        padding: { top: v.chrome.top + FIT_MARGIN, right: FIT_MARGIN, bottom: v.chrome.bottom + v.sheetHeight + FIT_MARGIN, left: FIT_MARGIN },
        duration: FLY_MS,
      });
      return;
    }
    // Fly close to the point, but not closer than the current view; the padding keeps
    // the point in the middle of what the search bar and the sheet leave visible.
    const zoom = Math.max(v.view.zoom, zoomForDelta(POINT_DELTA, width));
    camera.current?.easeTo({
      center: [focus.lon, focus.lat],
      zoom,
      padding: { top: v.chrome.top, bottom: v.chrome.bottom + v.sheetHeight },
      duration: FLY_MS,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  const onRegionDidChange = useCallback((state: ViewState) => {
    setView({ lon: state.center[0], lat: state.center[1], zoom: state.zoom, bounds: [...state.bounds] as [number, number, number, number] });
  }, []);

  // Spots with people, a holding district or your membership always stand alone; everything else
  // goes into the cluster index (features/courts/map-items.ts, shared with the web map).
  const index = useMemo(() => buildClusterIndex(courts, liveCounts, joined, holders), [courts, liveCounts, joined, holders]);

  /**
   * Tapping a cluster opens it: zoom so all its courts fill the screen. A big
   * cluster opens into its smaller clusters, a small one zooms in close. It
   * always zooms at least to where the cluster splits.
   */
  const expand = useCallback(
    (clusterId: number, lat: number, lon: number) => {
      const v = viewRef.current;
      // Fit into what the search and the tab bar leave visible (the camera padding keeps the centre there).
      const visibleHeight = Math.max(height - v.chrome.top - v.chrome.bottom, height / 2);
      const padding = { top: v.chrome.top, bottom: v.chrome.bottom };
      try {
        const leaves = index.getLeaves(clusterId, Infinity).map((f) => f.geometry.coordinates as [number, number]);
        const fit = leaves.length > 0 ? fitZoom(leaves, width, visibleHeight) : { zoom: NaN, lat, lon };
        const expansion = index.getClusterExpansionZoom(clusterId);
        const wanted = Number.isFinite(fit.zoom) ? Math.max(fit.zoom, expansion) : expansion;
        const target = clamp(wanted, CLUSTER_MIN_TARGET_ZOOM, CLUSTER_MAX_TARGET_ZOOM);
        const centre: [number, number] =
          Number.isFinite(fit.lat) && Number.isFinite(fit.lon) ? [fit.lon, fit.lat] : [lon, lat];
        camera.current?.flyTo({ center: centre, zoom: target, padding, duration: CLUSTER_FLY_MS });
      } catch (e) {
        // Shows up in the Expo dev server log; degrade to a plain zoom-in on the bubble.
        console.error('Cluster zoom failed', e);
        camera.current?.flyTo({
          center: [lon, lat],
          zoom: v.view.zoom + Math.log2(FALLBACK_ZOOM_FACTOR),
          padding,
          duration: CLUSTER_FLY_MS,
        });
      }
    },
    [index, width, height],
  );

  const zoom = view.zoom;
  const big = zoom >= PINS_FROM_ZOOM;

  const items = useMemo(
    () =>
      computeItems({
        courts,
        index,
        bounds: padBounds(view.bounds, PAD),
        zoom,
        liveCounts,
        holders,
        joined,
        selectedId,
      }),
    [courts, index, view, zoom, liveCounts, holders, joined, selectedId],
  );

  // Heat for every live spot, even off-screen ones, so it's visible while panning.
  const hot = useMemo(() => courts.filter((c) => (liveCounts.get(c.id) ?? 0) > 0), [courts, liveCounts]);

  // Draw order = z order: you, then heat, then quiet spots and clusters, then the design's pins.
  const plain = items.filter((i) => i.kind !== 'spot');
  const spots = items.filter((i) => i.kind === 'spot');

  return (
    <MapLibre
      style={{ flex: 1 }}
      mapStyle={MAP_STYLE as unknown as RNStyleSpecification}
      onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
      onRegionDidChange={(e) => onRegionDidChange(e.nativeEvent)}
      onPress={() => {
        if (Date.now() - pressedAt.current < PRESS_GUARD_MS) return;
        onDeselect();
      }}
      // What the search bar and the tab bar cover: the map's centre stays in the visible part.
      contentInset={{ top: chrome.top, right: 0, bottom: chrome.bottom, left: 0 }}
      touchRotate={false}
      touchPitch={false}
      compass={false}
    >
      <Camera
        ref={camera}
        initialViewState={{ center: [MUNICH_LON, MUNICH_LAT], zoom: initial.zoom }}
        minZoom={8}
        maxZoom={19}
      />
      {userLocation ? (
        <Marker lngLat={[userLocation.lon, userLocation.lat]} anchor="center">
          <View
            style={{
              width: 18,
              height: 18,
              borderRadius: 9,
              backgroundColor: colors.primary,
              borderWidth: 3,
              borderColor: colors.card,
            }}
          />
        </Marker>
      ) : null}
      {hot.map((court) => (
        <HeatGlow
          key={`heat-${court.id}:${glowBucket(liveCounts.get(court.id) ?? 1)}`}
          court={court}
          people={liveCounts.get(court.id) ?? 1}
          onSelect={onSelect}
          onPress={notePress}
        />
      ))}
      {plain.map((item) =>
        item.kind === 'group' ? (
          <GroupMarker
            key={item.key}
            id={item.id}
            lat={item.lat}
            lon={item.lon}
            count={item.count}
            sport={item.sport}
            onExpand={expand}
            onPress={notePress}
          />
        ) : (
          <CourtMarker key={item.key} court={item.court} joined={item.joined} big={big} onSelect={onSelect} onPress={notePress} />
        ),
      )}
      {spots.map((item) => (
        <SpotMarker
          key={item.key}
          court={item.court}
          live={item.live}
          district={item.district}
          selected={item.selected}
          onSelect={onSelect}
          onPress={notePress}
        />
      ))}
    </MapLibre>
  );
}

/** The common case: a court as a pre-rendered image at its natural size. */
const CourtMarker = memo(function CourtMarker(props: {
  court: Court;
  joined: boolean;
  big: boolean;
  onSelect: (c: Court) => void;
  onPress: () => void;
}) {
  const { court, joined, big, onSelect, onPress } = props;
  const image = big ? (joined ? JOINED_PIN : PIN) : joined ? JOINED_DOT : DOT;
  return (
    <Marker
      lngLat={[court.lon, court.lat]}
      anchor="center"
      accessibilityLabel={spotPinLabel(court, 0, undefined)}
      onPress={() => {
        onPress();
        onSelect(court);
      }}
    >
      <Image source={image} />
    </Marker>
  );
});

/** Several courts close together: a pre-rendered white bubble with the count. */
const GroupMarker = memo(function GroupMarker(props: {
  id: number;
  lat: number;
  lon: number;
  count: number;
  sport: Sport;
  onExpand: (id: number, lat: number, lon: number) => void;
  onPress: () => void;
}) {
  const { id, lat, lon, count, sport, onExpand, onPress } = props;
  const i = groupIndex(count);
  return (
    <Marker
      lngLat={[lon, lat]}
      anchor="center"
      accessibilityLabel={t('map.clusterA11y', { count: GROUP_LABELS[i], sport: sportLabel(sport) })}
      onPress={() => {
        onPress();
        onExpand(id, lat, lon);
      }}
    >
      <Image source={GROUP[i]} />
    </Marker>
  );
});

/**
 * The design's pin (people there, in the holding district's colour): the only
 * markers drawn from React views. Anchored at its pointer's tip (the view's
 * bottom minus the padding under the tip).
 */
const SpotMarker = memo(function SpotMarker(props: {
  court: Court;
  live: number;
  district: DistrictId | undefined;
  selected: boolean;
  onSelect: (c: Court) => void;
  onPress: () => void;
}) {
  const { court, live, district, selected, onSelect, onPress } = props;
  return (
    <Marker
      lngLat={[court.lon, court.lat]}
      anchor="bottom"
      offset={[0, 4]}
      accessibilityLabel={spotPinLabel(court, live, district === undefined ? undefined : districtById(district).name)}
      onPress={() => {
        onPress();
        onSelect(court);
      }}
    >
      <SpotPin live={live} district={district} selected={selected} />
    </Marker>
  );
});

/** Heat glows go 1…6 people; the key and the image use the same bucket. */
const glowBucket = (people: number) => clamp(people, 1, GLOW_MAX_PEOPLE);

/**
 * The heat glow under a live spot: a pre-rendered image in the `live` teal
 * (scripts/make-map-dots.mjs), so it keeps its size on screen at every zoom
 * and grows with the people there. Tapping it selects the spot, like tapping
 * its pin.
 */
const HeatGlow = memo(function HeatGlow(props: { court: Court; people: number; onSelect: (c: Court) => void; onPress: () => void }) {
  const { court, people, onSelect, onPress } = props;
  return (
    <Marker
      lngLat={[court.lon, court.lat]}
      anchor="center"
      onPress={() => {
        onPress();
        onSelect(court);
      }}
    >
      <Image source={GLOW[glowBucket(people) - 1]} />
    </Marker>
  );
});
