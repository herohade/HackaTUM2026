import * as Linking from 'expo-linking';

import { directionsUrl, type Platform } from '@/features/courts/map-spots';

/**
 * Walking directions to a spot in the phone's maps app (OpenStreetMap on the
 * web). Resolves false when nothing could open it; the failure is logged here,
 * so callers only decide whether to tell the player.
 */
export async function openDirections(to: { lat: number; lon: number }): Promise<boolean> {
  try {
    await Linking.openURL(directionsUrl(to, currentPlatform()));
    return true;
  } catch (e) {
    console.warn('Opening directions failed:', e);
    return false;
  }
}

function currentPlatform(): Platform {
  if (process.env.EXPO_OS === 'ios') return 'ios';
  if (process.env.EXPO_OS === 'android') return 'android';
  return 'web';
}
