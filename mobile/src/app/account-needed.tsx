/**
 * "Log in to play": a card over the faded screen behind (a transparent modal,
 * like "Location is off"). Opens when a guest tries something that needs an
 * account (components/auth/require-account.ts). Log in and Create an account
 * take its place, so back from them returns to where the guest was.
 */
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Mascot } from '@/components/mascot/mascot';
import { goBack } from '@/components/screen-header';
import { SheetCard } from '@/components/sheet-card';
import { useT } from '@/features/i18n';
import { colors, radius, space, type } from '@/theme/tokens';

const KINDL_SIZE = 120;

export default function AccountNeededScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('request.notNow')}
        onPress={goBack}
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
      />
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
        <Mascot pose="paddle" size={KINDL_SIZE} groundColor={colors.track} />
        <Text accessibilityRole="header" style={[type.title, { color: colors.text, textAlign: 'center' }]}>
          {t('account.title')}
        </Text>
        <Text style={[type.body, { color: colors.body, textAlign: 'center' }]}>
          {t('account.text')}
        </Text>
        <View style={{ alignSelf: 'stretch', gap: space.snug, marginTop: space.tight }}>
          <Button label={t('common.logIn')} size="lg" onPress={() => router.replace('/login')} />
          <Button label={t('account.create')} variant="outline" onPress={() => router.replace('/signup')} />
          <Button label={t('request.notNow')} variant="ghost" size="sm" onPress={goBack} />
        </View>
      </SheetCard>
    </View>
  );
}
