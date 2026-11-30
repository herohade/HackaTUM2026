/**
 * The design's map colours on OpenFreeMap's free OpenStreetMap vector tiles
 * (no API key anywhere): lavender land, mint parks, blue water, white roads;
 * shops, transit and road icons have no labels (no poi/road symbol layers).
 *
 * Shared by the native map (components/court-map-native.tsx, MapLibre RN) and
 * the web map (components/court-map.web.tsx, maplibre-gl) — both speak the
 * MapLibre style spec. Pure: no runtime imports but the theme tokens, so it
 * can be used from either platform's bundle.
 */
import type { StyleSpecification } from 'maplibre-gl';

import { colors } from '@/theme/tokens';

export const MAP_STYLE: StyleSpecification = {
  version: 8,
  name: 'Meetball',
  sources: {
    openfreemap: {
      type: 'vector',
      url: 'https://tiles.openfreemap.org/planet',
      attribution: '© OpenStreetMap contributors',
    },
  },
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': colors.mapBg } },
    {
      id: 'water',
      type: 'fill',
      source: 'openfreemap',
      'source-layer': 'water',
      paint: { 'fill-color': colors.water },
    },
    {
      id: 'waterway',
      type: 'line',
      source: 'openfreemap',
      'source-layer': 'waterway',
      paint: { 'line-color': colors.water, 'line-width': 1 },
    },
    {
      id: 'park',
      type: 'fill',
      source: 'openfreemap',
      'source-layer': 'park',
      paint: { 'fill-color': colors.park },
    },
    {
      id: 'landcover',
      type: 'fill',
      source: 'openfreemap',
      'source-layer': 'landcover',
      filter: ['match', ['get', 'class'], ['wood', 'grass', 'scrub'], true, false],
      paint: { 'fill-color': colors.park, 'fill-opacity': 0.6 },
    },
    {
      id: 'buildings',
      type: 'fill',
      source: 'openfreemap',
      'source-layer': 'building',
      minzoom: 13,
      paint: { 'fill-color': '#E2DBF7' },
    },
    {
      id: 'roads',
      type: 'line',
      source: 'openfreemap',
      // OpenFreeMap's tiles use the newer OpenMapTiles schema: "road" is "transportation" there.
      'source-layer': 'transportation',
      minzoom: 8,
      paint: {
        'line-color': colors.road,
        'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.6, 12, 1.2, 15, 2.5, 18, 5, 20, 9],
      },
    },
    {
      id: 'place-labels',
      type: 'symbol',
      source: 'openfreemap',
      'source-layer': 'place',
      minzoom: 6,
      filter: ['match', ['get', 'class'], ['city', 'locality', 'town', 'village', 'suburb', 'neighbourhood'], true, false],
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Noto Sans Bold'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 6, 10, 12, 13, 16, 18],
        'text-max-width': 8,
      },
      paint: { 'text-color': colors.muted, 'text-halo-color': colors.mapBg, 'text-halo-width': 1.5 },
    },
    {
      id: 'water-labels',
      type: 'symbol',
      source: 'openfreemap',
      'source-layer': 'water_name',
      minzoom: 10,
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Noto Sans Regular'],
        'text-size': 11,
        'symbol-placement': 'line',
      },
      paint: { 'text-color': colors.waterText, 'text-halo-color': colors.water, 'text-halo-width': 1 },
    },
  ],
};
