import { isRunningInExpoGo } from 'expo';

/**
 * Whether this build can draw the real map (MapLibre, with OpenFreeMap's
 * OpenStreetMap tiles; no API key anywhere).
 *
 * - Web: yes, via maplibre-gl (components/court-map.web.tsx).
 * - iOS and Android: every build of ours has the native map, except Expo Go,
 *   which does not ship MapLibre's native module (react-native-maps worked
 *   there through Expo Go's own Google Maps key). Develop with a dev build
 *   (`npx expo run:android`, `npx expo run:ios`) to see the map.
 *
 * Without a map (Expo Go), the Map tab shows every spot as a list (components/court-list.tsx).
 */
export const HAS_MAP = !isRunningInExpoGo();
