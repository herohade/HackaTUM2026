import Constants, { ExecutionEnvironment } from 'expo-constants';

/**
 * Whether this build can draw the real map (react-native-maps).
 *
 * - Web: never; react-native-maps has no web build.
 * - iOS: always (Apple Maps needs no key).
 * - Android: Google Maps needs an API key in the build. Expo Go brings its own;
 *   our own builds (the APK) have none and would crash when the map opens. Set
 *   EXPO_PUBLIC_GOOGLE_MAPS=1 when building with `android.config.googleMaps.apiKey`
 *   in app.json (the key itself isn't readable at runtime).
 *
 * Without a map, the Map tab shows every spot as a list (components/court-list.tsx).
 */
export const HAS_MAP =
  process.env.EXPO_OS === 'ios' ||
  (process.env.EXPO_OS === 'android' &&
    (Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
      process.env.EXPO_PUBLIC_GOOGLE_MAPS === '1'));
