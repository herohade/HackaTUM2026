// The web map: maplibre-gl (the browser build of the same MapLibre engine the
// native app uses), with the same OpenFreeMap style, clustering and pins as
// the native map (features/courts/map-style.ts, features/courts/map-items.ts).
import 'maplibre-gl/dist/maplibre-gl.css';

import maplibregl from 'maplibre-gl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ImageRequireSource } from 'react-native';
import { createRoot, type Root } from 'react-dom/client';

import { DOT, GLOW, GROUP, JOINED_DOT, JOINED_PIN, PIN } from '@/components/map-images';
import { SpotPin } from '@/components/map-location-empty/map-pins';
import type { CourtMapProps } from '@/components/court-map';
import { fitZoom, GROUP_LABELS, groupIndex } from '@/features/courts/clusters';
import {
  buildClusterIndex,
  clamp,
  CLUSTER_MAX_ZOOM,
  computeItems,
  PAD,
  padBounds,
  PINS_FROM_ZOOM,
  zoomForDelta,
} from '@/features/courts/map-items';
import { MAP_STYLE } from '@/features/courts/map-style';
import { spotPinLabel } from '@/features/courts/map-spots';
import { districtById } from '@/features/districts/districts';
import { sportLabel, t } from '@/features/i18n';
import { colors } from '@/theme/tokens';

export type { CourtMapProps, FocusTarget, MapFocus } from '@/components/court-map';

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
/** A click on a pin also reaches the map's click handler; ignore those for this long. */
const PRESS_GUARD_MS = 350;

type Viewport = { zoom: number; bounds: [number, number, number, number] };

/** An asset require as a URL the browser can load (on web, Metro gives `{ uri }`). */
const assetUrl = (src: ImageRequireSource): string => {
  if (typeof src === 'string') return src;
  return (src as unknown as { uri?: string }).uri ?? String(src);
};

const glowBucket = (people: number) => clamp(people, 1, GLOW_MAX_PEOPLE);

const initialViewport = (): Viewport => {
  const width = typeof window === 'undefined' ? 390 : window.innerWidth;
  const zoom = zoomForDelta(MUNICH_DELTA, width);
  const lonDelta = (360 * (width / 256)) / 2 ** zoom;
  const latDelta = lonDelta * Math.cos((MUNICH_LAT * Math.PI) / 180) * (window.innerHeight / width);
  return { zoom, bounds: [MUNICH_LON - lonDelta / 2, MUNICH_LAT - latDelta / 2, MUNICH_LON + lonDelta / 2, MUNICH_LAT + latDelta / 2] };
};

/** The map on web; court-map.tsx (native) lazy-loads court-map-native.tsx instead. */
export function CourtMap(props: CourtMapProps) {
  const { courts, liveCounts, holders, joined, selectedId, onSelect, userLocation, focus, chrome } = props;
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const propsRef = useRef(props);
  useEffect(() => {
    propsRef.current = props;
  });
  const pressedAt = useRef(0);
  const notePress = useCallback(() => {
    pressedAt.current = Date.now();
  }, []);

  const [view, setView] = useState<Viewport>(initialViewport);

  // The map itself, created once.
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;
    const map = new maplibregl.Map({
      container,
      style: MAP_STYLE,
      center: [MUNICH_LON, MUNICH_LAT],
      zoom: zoomForDelta(MUNICH_DELTA, container.clientWidth || window.innerWidth),
      minZoom: 8,
      maxZoom: 19,
      dragRotate: false,
      pitchWithRotate: false,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    const sync = () => {
      const b = map.getBounds();
      setView({ zoom: map.getZoom(), bounds: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()] });
    };
    map.on('moveend', sync);
    map.on('click', () => {
      if (Date.now() - pressedAt.current < PRESS_GUARD_MS) return;
      propsRef.current.onDeselect();
    });
    sync();
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // What the search bar and the tab bar cover: the map's centre stays in the visible part.
  useEffect(() => {
    mapRef.current?.setPadding({ top: chrome.top, right: 0, bottom: chrome.bottom, left: 0 });
  }, [chrome]);

  // Spots with people, a holding district or your membership always stand alone; everything else
  // goes into the cluster index (features/courts/map-items.ts, shared with the native map).
  const index = useMemo(() => buildClusterIndex(courts, liveCounts, joined, holders), [courts, liveCounts, joined, holders]);

  const items = useMemo(
    () =>
      computeItems({
        courts,
        index,
        bounds: padBounds(view.bounds, PAD),
        zoom: view.zoom,
        liveCounts,
        holders,
        joined,
        selectedId,
      }),
    [courts, index, view, liveCounts, holders, joined, selectedId],
  );

  // Heat for every live spot, even off-screen ones, so it's visible while panning.
  const hot = useMemo(() => courts.filter((c) => (liveCounts.get(c.id) ?? 0) > 0), [courts, liveCounts]);
  const big = view.zoom >= PINS_FROM_ZOOM;

  /**
   * Tapping a cluster opens it: zoom so all its courts fill the screen. A big
   * cluster opens into its smaller clusters, a small one zooms in close. It
   * always zooms at least to where the cluster splits.
   */
  const expand = useCallback(
    (clusterId: number, lat: number, lon: number) => {
      const map = mapRef.current;
      if (!map) return;
      const { chrome: covered } = propsRef.current;
      const width = map.getContainer().clientWidth;
      const height = map.getContainer().clientHeight;
      // Fit into what the search and the tab bar leave visible (the camera padding keeps the centre there).
      const visibleHeight = Math.max(height - covered.top - covered.bottom, height / 2);
      const padding = { top: covered.top, bottom: covered.bottom };
      try {
        const leaves = index.getLeaves(clusterId, Infinity).map((f) => f.geometry.coordinates as [number, number]);
        const fit = leaves.length > 0 ? fitZoom(leaves, width, visibleHeight) : { zoom: NaN, lat, lon };
        const expansion = index.getClusterExpansionZoom(clusterId);
        const wanted = Number.isFinite(fit.zoom) ? Math.max(fit.zoom, expansion) : expansion;
        const target = clamp(wanted, CLUSTER_MIN_TARGET_ZOOM, CLUSTER_MAX_TARGET_ZOOM);
        const centre: [number, number] = Number.isFinite(fit.lat) && Number.isFinite(fit.lon) ? [fit.lon, fit.lat] : [lon, lat];
        map.flyTo({ center: centre, zoom: target, padding, duration: CLUSTER_FLY_MS });
      } catch (e) {
        // Shows up in the browser console; degrade to a plain zoom-in on the bubble.
        console.error('Cluster zoom failed', e);
        map.flyTo({ center: [lon, lat], zoom: map.getZoom() + Math.log2(FALLBACK_ZOOM_FACTOR), padding, duration: CLUSTER_FLY_MS });
      }
    },
    [index],
  );
  const expandRef = useRef(expand);
  useEffect(() => {
    expandRef.current = expand;
  }, [expand]);

  // Fly when asked (a new `key` flies again, even to the same place).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focus) return;
    const { chrome: covered, sheetHeight: sheet } = propsRef.current;
    if (focus.kind === 'fit') {
      if (focus.points.length === 0) return;
      let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
      for (const p of focus.points) {
        minLon = Math.min(minLon, p.lon);
        maxLon = Math.max(maxLon, p.lon);
        minLat = Math.min(minLat, p.lat);
        maxLat = Math.max(maxLat, p.lat);
      }
      map.fitBounds(
        [
          [minLon, minLat],
          [maxLon, maxLat],
        ],
        { padding: { top: covered.top + FIT_MARGIN, right: FIT_MARGIN, bottom: covered.bottom + sheet + FIT_MARGIN, left: FIT_MARGIN }, duration: FLY_MS },
      );
      return;
    }
    // Fly close to the point, but not closer than the current view; the padding keeps
    // the point in the middle of what the search bar and the sheet leave visible.
    const zoom = Math.max(map.getZoom(), zoomForDelta(POINT_DELTA, map.getContainer().clientWidth));
    map.easeTo({ center: [focus.lon, focus.lat], zoom, padding: { top: covered.top, bottom: covered.bottom + sheet }, duration: FLY_MS });
  }, [focus]);

  // Markers, reconciled by key when the view or the data changes (an unchanged key keeps its
  // marker and pin root). Draw order = z order: you, then heat, then quiet spots and
  // clusters, then the design's pins.
  const markersRef = useRef<Map<string, { marker: maplibregl.Marker; root?: Root }>>(new Map());
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const prev = markersRef.current;
    const next = new Map<string, { marker: maplibregl.Marker; root?: Root }>();
    // Unmounting a root synchronously while React renders logs an error; defer it.
    const unmountLater = (root?: Root) => {
      if (root) setTimeout(() => root.unmount(), 0);
    };
    const image = (src: ImageRequireSource, label: string) => {
      const el = document.createElement('img');
      el.src = assetUrl(src);
      el.alt = label;
      el.setAttribute('aria-label', label);
      el.draggable = false;
      return el;
    };
    const entries: {
      key: string;
      lngLat: [number, number];
      make: () => { element: HTMLElement; anchor?: maplibregl.PositionAnchor; offset?: [number, number]; onTap?: () => void; root?: Root };
    }[] = [];

    if (userLocation) {
      entries.push({
        key: 'me',
        lngLat: [userLocation.lon, userLocation.lat],
        make: () => {
          const el = document.createElement('div');
          el.setAttribute('aria-label', 'Your location');
          el.style.cssText = `width:18px;height:18px;border-radius:9px;background:${colors.primary};border:3px solid ${colors.card};box-sizing:border-box;`;
          return { element: el };
        },
      });
    }
    for (const court of hot) {
      const people = liveCounts.get(court.id) ?? 1;
      entries.push({
        key: `heat-${court.id}:${glowBucket(people)}`,
        lngLat: [court.lon, court.lat],
        make: () => ({
          element: image(GLOW[glowBucket(people) - 1], spotPinLabel(court, people, undefined)),
          onTap: () => onSelect(court),
        }),
      });
    }
    for (const item of items) {
      if (item.kind === 'spot') continue;
      if (item.kind === 'group') {
        const i = groupIndex(item.count);
        entries.push({
          key: item.key,
          lngLat: [item.lon, item.lat],
          make: () => ({
            element: image(GROUP[i], t('map.clusterA11y', { count: GROUP_LABELS[i], sport: sportLabel(item.sport) })),
            onTap: () => expandRef.current(item.id, item.lat, item.lon),
          }),
        });
      } else {
        const src = big ? (item.joined ? JOINED_PIN : PIN) : item.joined ? JOINED_DOT : DOT;
        entries.push({
          // `big` is in the key: zooming past PINS_FROM_ZOOM swaps the dot for the pin.
          key: `${item.key}:${big ? 'pin' : 'dot'}`,
          lngLat: [item.court.lon, item.court.lat],
          make: () => ({
            element: image(src, spotPinLabel(item.court, 0, undefined)),
            onTap: () => onSelect(item.court),
          }),
        });
      }
    }
    for (const item of items) {
      if (item.kind !== 'spot') continue;
      entries.push({
        key: item.key,
        lngLat: [item.court.lon, item.court.lat],
        make: () => {
          const el = document.createElement('div');
          el.setAttribute('aria-label', spotPinLabel(item.court, item.live, item.district === undefined ? undefined : districtById(item.district).name));
          const root = createRoot(el);
          root.render(<SpotPin live={item.live} district={item.district} selected={item.selected} />);
          return { element: el, anchor: 'bottom' as const, offset: [0, 4] as [number, number], onTap: () => onSelect(item.court), root };
        },
      });
    }

    for (const entry of entries) {
      const existing = prev.get(entry.key);
      if (existing) {
        next.set(entry.key, existing);
        continue;
      }
      const { element, anchor, offset, onTap, root } = entry.make();
      if (onTap) {
        element.style.cursor = 'pointer';
        element.addEventListener('click', (e) => {
          e.stopPropagation();
          notePress();
          onTap();
        });
      }
      const marker = new maplibregl.Marker({ element, anchor: anchor ?? 'center', offset })
        .setLngLat(entry.lngLat)
        .addTo(map);
      next.set(entry.key, { marker, root });
    }
    for (const [key, m] of prev) {
      if (!next.has(key)) {
        m.marker.remove();
        unmountLater(m.root);
      }
    }
    markersRef.current = next;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, hot, big, userLocation, liveCounts, onSelect]);

  // Unmount the pin roots when the map goes away.
  useEffect(
    () => () => {
      for (const m of markersRef.current.values()) {
        if (m.root) setTimeout(() => m.root?.unmount(), 0);
      }
      markersRef.current = new Map();
    },
    [],
  );

  return <div ref={containerRef} style={{ flex: 1, minHeight: 0 }} />;
}
