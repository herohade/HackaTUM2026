import { useEffect, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import MapView, { Marker, type Region } from 'react-native-maps';

import type { Court } from '@/features/courts/osm';
import { SPORTS } from '@/features/courts/sports';
import type { LatLon } from '@/features/location/use-location';
import { useTokens } from '@/theme/tokens';

export type CourtMapProps = {
  courts: Court[];
  liveCounts: Map<string, number>;
  onSelect: (court: Court) => void;
  userLocation: LatLon | null;
  /** Bump to fly the map to the user's location. */
  recenterKey: number;
};

const MUNICH: Region = { latitude: 48.1374, longitude: 11.5755, latitudeDelta: 0.06, longitudeDelta: 0.06 };
/** Rendering 1,700 custom markers stutters; draw only what's in view. */
const MAX_MARKERS = 250;

export function CourtMap({ courts, liveCounts, onSelect, userLocation, recenterKey }: CourtMapProps) {
  const map = useRef<MapView>(null);
  const [region, setRegion] = useState<Region>(MUNICH);
  useEffect(() => {
    if (recenterKey > 0 && userLocation) {
      map.current?.animateToRegion(
        { latitude: userLocation.lat, longitude: userLocation.lon, latitudeDelta: 0.02, longitudeDelta: 0.02 },
        400,
      );
    }
  }, [recenterKey, userLocation]);

  const visible = useMemo(() => {
    const padLat = region.latitudeDelta * 0.6;
    const padLon = region.longitudeDelta * 0.6;
    const inView = courts.filter(
      (c) => Math.abs(c.lat - region.latitude) < padLat && Math.abs(c.lon - region.longitude) < padLon,
    );
    // Live courts first, then bigger spots, so the cap drops the least interesting pins.
    inView.sort((a, b) => (liveCounts.get(b.id) ?? 0) - (liveCounts.get(a.id) ?? 0) || b.count - a.count);
    return inView.slice(0, MAX_MARKERS);
  }, [courts, region, liveCounts]);

  // Custom marker views must draw once with tracking on, otherwise Android
  // may render them blank. Track for a moment after each change, then stop
  // (tracking every marker constantly is what makes maps stutter).
  const [settled, setSettled] = useState<Court[] | null>(null);
  const tracking = settled !== visible;
  useEffect(() => {
    const id = setTimeout(() => setSettled(visible), 800);
    return () => clearTimeout(id);
  }, [visible]);

  return (
    <MapView
      ref={map}
      style={{ flex: 1 }}
      initialRegion={MUNICH}
      onRegionChangeComplete={setRegion}
      showsUserLocation
      showsMyLocationButton={false}
      showsPointsOfInterests={false}
      toolbarEnabled={false}
    >
      {visible.map((court) => (
        <Marker
          key={`${court.id}:${liveCounts.get(court.id) ?? 0}`}
          coordinate={{ latitude: court.lat, longitude: court.lon }}
          onPress={() => onSelect(court)}
          tracksViewChanges={tracking}
          anchor={{ x: 0.5, y: 0.5 }}
        >
          <CourtPin court={court} live={liveCounts.get(court.id) ?? 0} />
        </Marker>
      ))}
    </MapView>
  );
}

function CourtPin({ court, live }: { court: Court; live: number }) {
  const t = useTokens();
  const sport = SPORTS[court.sport];
  return (
    <View style={{ padding: 6 }}>
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          backgroundColor: sport.color,
          borderWidth: live > 0 ? 3 : 2,
          borderColor: live > 0 ? t.live : '#FFFFFF',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ fontSize: 16 }}>{sport.emoji}</Text>
      </View>
      {live > 0 && (
        <View
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            minWidth: 20,
            height: 20,
            paddingHorizontal: 5,
            borderRadius: 10,
            backgroundColor: t.live,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ fontSize: 12, fontWeight: '800', color: t.onLive }}>{live}</Text>
        </View>
      )}
    </View>
  );
}
