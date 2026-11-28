import { useEffect, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import MapView, { Circle, Marker, type Region } from 'react-native-maps';

import type { Access } from '@/features/community/facts';
import type { Court } from '@/features/courts/osm';
import { SPORTS } from '@/features/courts/sports';
import type { LatLon } from '@/features/location/use-location';
import { useTokens } from '@/theme/tokens';

export type CourtMapProps = {
  courts: Court[];
  liveCounts: Map<string, number>;
  /** What people voted (or OSM says) about access; private courts are faded. */
  access: Map<string, Access>;
  onSelect: (court: Court) => void;
  userLocation: LatLon | null;
  /** Bump to fly the map to the user's location. */
  recenterKey: number;
};

const MUNICH: Region = { latitude: 48.1374, longitude: 11.5755, latitudeDelta: 0.06, longitudeDelta: 0.06 };
/** Rendering 1,700 custom markers stutters; draw only what's in view. */
const MAX_MARKERS = 250;

/**
 * Heat around courts where people are checked in. Three stacked translucent
 * circles (gold → orange → red towards the centre) read as a glow. Sized in
 * metres, so busy spots stay visible when you zoom out over the whole city.
 */
const HEAT_RINGS = [
  { scale: 1, color: 'rgba(242, 183, 5, 0.16)' },
  { scale: 0.62, color: 'rgba(245, 130, 20, 0.2)' },
  { scale: 0.32, color: 'rgba(230, 60, 30, 0.26)' },
];
const heatRadius = (people: number) => Math.min(120 + 70 * people, 600);

/** Pins grow with the number of people there, up to 6. */
export const pinSize = (people: number) => 34 + Math.min(people, 6) * 6;

export function CourtMap({ courts, liveCounts, access, onSelect, userLocation, recenterKey }: CourtMapProps) {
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

  // Heat is drawn for every live court, even off-screen ones, so it's visible while panning.
  const hot = useMemo(() => courts.filter((c) => (liveCounts.get(c.id) ?? 0) > 0), [courts, liveCounts]);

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
      {hot.flatMap((court) => {
        const r = heatRadius(liveCounts.get(court.id) ?? 0);
        return HEAT_RINGS.map((ring, i) => (
          <Circle
            key={`heat-${court.id}-${i}`}
            center={{ latitude: court.lat, longitude: court.lon }}
            radius={r * ring.scale}
            fillColor={ring.color}
            strokeWidth={0}
            strokeColor="transparent"
            zIndex={1}
          />
        ));
      })}

      {visible.map((court) => {
        const live = liveCounts.get(court.id) ?? 0;
        const a = access.get(court.id);
        return (
          <Marker
            key={`${court.id}:${live}:${a ?? ''}`}
            coordinate={{ latitude: court.lat, longitude: court.lon }}
            onPress={() => onSelect(court)}
            tracksViewChanges={tracking}
            anchor={{ x: 0.5, y: 0.5 }}
            zIndex={live > 0 ? 100 + live : a === 'private' ? 2 : 10}
          >
            <CourtPin court={court} live={live} access={a} />
          </Marker>
        );
      })}
    </MapView>
  );
}

function CourtPin({ court, live, access }: { court: Court; live: number; access?: Access }) {
  const t = useTokens();
  const sport = SPORTS[court.sport];
  const size = pinSize(live);
  return (
    <View style={{ padding: 6, opacity: access === 'private' ? 0.4 : 1 }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: sport.color,
          borderWidth: live > 0 ? 3 : 2,
          borderColor: live > 0 ? t.live : '#FFFFFF',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ fontSize: Math.round(size * 0.47) }}>{sport.emoji}</Text>
      </View>
      {live > 0 && (
        <View
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            minWidth: 22,
            height: 22,
            paddingHorizontal: 5,
            borderRadius: 11,
            backgroundColor: t.live,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ fontSize: 13, fontWeight: '800', color: t.onLive }}>{live}</Text>
        </View>
      )}
      {access === 'restricted' && (
        <View
          style={{
            position: 'absolute',
            bottom: 2,
            left: 2,
            width: 18,
            height: 18,
            borderRadius: 9,
            backgroundColor: '#FFFFFF',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ fontSize: 10 }}>🔒</Text>
        </View>
      )}
    </View>
  );
}
