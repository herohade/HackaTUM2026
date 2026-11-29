import { router } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Ball, Basketball } from '@/components/art';
import { Float } from '@/components/motion';
import { tap } from '@/components/tap';
import type { Sport } from '@/features/courts/osm';
import { useCourts } from '@/features/courts/use-courts';
import { HOME_SPORTS, sportCount, sportCountLabel } from '@/features/home/home-cards';
import { sportLabel, useT } from '@/features/i18n';
import { useUserLocation } from '@/features/location/use-location';
import { art, colors, insetShade, radius, shadow, space, type } from '@/theme/tokens';

const ART_HEIGHT = 96;
/** Depth of `shadow.cardRaised`, which the card sinks by when pressed. */
const CARD_DEPTH = 5;

/**
 * One card per sport with a real pitch count ("12 tables nearby"; all of
 * Munich while your location is unknown). Each opens the map on that sport.
 */
export function SportCards() {
  const { data: courts = [] } = useCourts();
  const location = useUserLocation();
  // Measures the distance to every court, so only when the courts or your position change.
  const captions = useMemo(
    () => HOME_SPORTS.map((sport) => ({ sport, caption: sportCountLabel(sport, sportCount(courts, sport, location)) })),
    [courts, location],
  );
  return (
    <View style={{ flexDirection: 'row', gap: space.md }}>
      {captions.map(({ sport, caption }) => (
        <SportCard key={sport} sport={sport} caption={caption} />
      ))}
    </View>
  );
}

function SportCard({ sport, caption }: { sport: Sport; caption: string }) {
  const t = useT();
  const label = sportLabel(sport);
  const open = () => {
    tap();
    // The map starts filtered on `sport`.
    router.navigate({ pathname: '/map', params: { sport } });
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${caption}`}
      accessibilityHint={t('home.sportCardHint')}
      onPress={open}
      style={({ pressed }) => ({
        flex: 1,
        minWidth: 0,
        backgroundColor: colors.card,
        borderRadius: radius.xxl,
        borderCurve: 'continuous',
        overflow: 'hidden',
        // Sinks onto its shadow when pressed, like the buttons.
        boxShadow: pressed ? undefined : shadow.cardRaised,
        transform: [{ translateY: pressed ? CARD_DEPTH : 0 }],
      })}
    >
      <SportArt sport={sport} />
      <View style={{ paddingTop: space.md, paddingHorizontal: space.cozy, paddingBottom: space.cozy, gap: space.xxs }}>
        <Text numberOfLines={1} style={[type.subhead, { color: colors.text }]}>
          {label}
        </Text>
        <Text style={[type.caption, { color: colors.muted }]}>{caption}</Text>
      </View>
    </Pressable>
  );
}

function SportArt({ sport }: { sport: Sport }) {
  if (sport === 'basketball') {
    return (
      <ArtPanel background={art.peach}>
        <Float style={{ position: 'absolute', top: space.md }}>
          <Basketball size={70} />
        </Float>
      </ArtPanel>
    );
  }
  return (
    <ArtPanel background={colors.coralSoft}>
      {/* Paddle head and ball, kept together and centred so they sit right on any card width. */}
      <View style={{ width: 90, height: ART_HEIGHT }}>
        <Float style={{ position: 'absolute', left: 0, top: space.md }}>
          <PaddleHead />
        </Float>
        <View style={{ position: 'absolute', left: 66, top: 48 }}>
          <Ball size={24} />
        </View>
      </View>
    </ArtPanel>
  );
}

function ArtPanel({ background, children }: { background: string; children: ReactNode }) {
  return (
    <View aria-hidden style={{ height: ART_HEIGHT, backgroundColor: background, alignItems: 'center' }}>
      {children}
    </View>
  );
}

/** The coral paddle head on the table tennis card (no handle, tilted). */
function PaddleHead() {
  return (
    <View
      style={{
        width: 62,
        height: 66,
        borderRadius: 31,
        backgroundColor: colors.coral,
        boxShadow: insetShade(-7, -8, colors.coralDeep),
        transform: [{ rotate: '-14deg' }],
      }}
    />
  );
}
