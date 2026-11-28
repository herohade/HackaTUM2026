/**
 * Design "9 Location is off": a card over the faded screen behind (a
 * transparent modal). Opens by itself once per session when the map finds
 * location denied or switched off, and from the locate and check-in buttons.
 * Closes on its own as soon as a position comes in (e.g. back from Settings).
 */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { useLocationGate } from '@/components/map-location-empty/hooks';
import { SearchingPin } from '@/components/map-location-empty/searching-pin';
import { MAX_CONTENT_WIDTH } from '@/components/screen';
import { goBack } from '@/components/screen-header';
import { SheetCard } from '@/components/sheet-card';
import { requestLocation } from '@/features/location/use-location';
import { colors, radius, shadow, space, type } from '@/theme/tokens';

/** The design shows the map at 45 % behind the card: the map's base colour over it at 55 %. */
const FADE = 0.55;

export default function LocationOffScreen() {
  const insets = useSafeAreaInsets();
  const gate = useLocationGate();
  const [asked, setAsked] = useState(false);

  useEffect(() => {
    if (gate === 'ready') goBack();
  }, [gate]);

  // Asks again when the OS allows it, otherwise opens this app's Settings.
  const turnOn = () => {
    requestLocation()
      .catch((e: unknown) => console.warn('Turning on location failed:', e))
      .finally(() => setAsked(true));
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.mapBg, opacity: FADE }]} />

      <View
        accessible
        accessibilityRole="text"
        style={{
          position: 'absolute',
          top: insets.top + space.md,
          left: space.gutter,
          right: space.gutter,
          maxWidth: MAX_CONTENT_WIDTH,
          alignSelf: 'center',
          height: 52,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.snug,
          paddingHorizontal: space.lg,
          borderRadius: radius.xl,
          borderCurve: 'continuous',
          backgroundColor: colors.card,
          boxShadow: shadow.float,
        }}
      >
        <Icon name="pin-off" size={22} color={colors.danger} />
        <Text style={[type.label, { color: colors.text }]}>Location is off</Text>
      </View>

      <SheetCard
        bottom={insets.bottom + space.gutter}
        entrance="pop"
        style={{
          left: space.lg,
          right: space.lg,
          borderRadius: radius.hero,
          paddingTop: space.xl,
          paddingHorizontal: space.gutter,
          paddingBottom: space.gutter,
          gap: space.cozy,
          alignItems: 'center',
        }}
      >
        <SearchingPin />
        <Text accessibilityRole="header" style={[type.title, { color: colors.text, textAlign: 'center' }]}>
          We can&apos;t see where you are
        </Text>
        <Text style={[type.body, { color: colors.body, textAlign: 'center' }]}>
          Turn on location to find spots near you and to check in. We only use it while the app is open, and other players never see
          your exact position.
        </Text>
        {asked && gate === 'off' && process.env.EXPO_OS === 'web' ? (
          <Text style={[type.caption, { color: colors.danger, textAlign: 'center' }]}>
            Your browser is blocking location for this site. Allow it in the site settings, then try again.
          </Text>
        ) : null}
        <View style={{ alignSelf: 'stretch', gap: space.snug, marginTop: space.tight }}>
          <Button label="Turn on location" size="lg" onPress={turnOn} />
          <Button
            label="Search for a spot by name"
            variant="outline"
            accessibilityHint="Opens the map's search; district names work too"
            onPress={() => router.dismissTo({ pathname: '/map', params: { search: '1' } })}
          />
          <Button label="Not now" variant="ghost" size="sm" onPress={goBack} />
        </View>
      </SheetCard>
    </View>
  );
}
