import { lazy, Suspense } from 'react';

import { CourtList } from '@/components/court-list';
import { HAS_MAP } from '@/features/courts/map-support';
import type { Court } from '@/features/courts/osm';
import type { Hold } from '@/features/districts/held-by';
import type { LatLon } from '@/features/location/use-location';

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

// Loaded only when the build can draw a map: in Expo Go the native module is not
// in the binary, and a top-level import would crash before HAS_MAP is checked.
const NativeCourtMap = lazy(() => import('@/components/court-map-native').then((m) => ({ default: m.NativeCourtMap })));

/** The map, or the list of spots in a build that can't draw one (Expo Go). */
export function CourtMap(props: CourtMapProps) {
  if (!HAS_MAP) return <CourtList {...props} />;
  return (
    <Suspense fallback={<CourtList {...props} />}>
      <NativeCourtMap {...props} />
    </Suspense>
  );
}
