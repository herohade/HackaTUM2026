import * as Location from 'expo-location';
import { useEffect, useState } from 'react';

export type LatLon = { lat: number; lon: number };

/** The user's position, or null if unknown / permission denied. Asks once. */
export function useUserLocation(): LatLon | null {
  const [pos, setPos] = useState<LatLon | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted' || cancelled) return;
      const last = await Location.getLastKnownPositionAsync();
      if (last && !cancelled) setPos({ lat: last.coords.latitude, lon: last.coords.longitude });
      const fresh = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (!cancelled) setPos({ lat: fresh.coords.latitude, lon: fresh.coords.longitude });
    })().catch((e) => console.warn('Location unavailable:', e));
    return () => {
      cancelled = true;
    };
  }, []);

  return pos;
}
