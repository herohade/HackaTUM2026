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
import { useT } from '@/features/i18n';
import { requestLocation } from '@/features/location/use-location';
import { colors, radius, shadow, space, type } from '@/theme/tokens';

/** The design shows the map at 45 % behind the card: the map's base colour over it at 55 %. */
const FADE = 0.55;

export default function LocationOffScreen() {
  const t = useT();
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
        <Text style={[type.label, { color: colors.text }]}>{t('location.off')}</Text>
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
          {t('location.title')}
        </Text>
        <Text style={[type.body, { color: colors.body, textAlign: 'center' }]}>
          {t('location.text')}
        </Text>
        {asked && gate === 'off' && process.env.EXPO_OS === 'web' ? (
          <Text style={[type.caption, { color: colors.danger, textAlign: 'center' }]}>
            {t('location.browserBlocked')}
          </Text>
        ) : null}
        <View style={{ alignSelf: 'stretch', gap: space.snug, marginTop: space.tight }}>
          <Button label={t('checkIn.turnOn')} size="lg" onPress={turnOn} />
          <Button
            label={t('location.search')}
            variant="outline"
            accessibilityHint={t('location.searchHint')}
            onPress={() => router.dismissTo({ pathname: '/map', params: { search: '1' } })}
          />
          <Button label={t('request.notNow')} variant="ghost" size="sm" onPress={goBack} />
        </View>
      </SheetCard>
    </View>
  );
}
