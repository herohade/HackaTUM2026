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
import { Kindl } from '@/components/kindl/kindl';
import { goBack } from '@/components/screen-header';
import { SheetCard } from '@/components/sheet-card';
import { colors, radius, space, type } from '@/theme/tokens';

const KINDL_SIZE = 120;

export default function AccountNeededScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Not now"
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
        <Kindl pose="paddle" size={KINDL_SIZE} groundColor={colors.track} />
        <Text accessibilityRole="header" style={[type.title, { color: colors.text, textAlign: 'center' }]}>
          Log in to play
        </Text>
        <Text style={[type.body, { color: colors.body, textAlign: 'center' }]}>
          Checking in, finding a buddy and joining a spot need a free account. The map stays open to everyone.
        </Text>
        <View style={{ alignSelf: 'stretch', gap: space.snug, marginTop: space.tight }}>
          <Button label="Log in" size="lg" onPress={() => router.replace('/login')} />
          <Button label="Create an account" variant="outline" onPress={() => router.replace('/signup')} />
          <Button label="Not now" variant="ghost" size="sm" onPress={goBack} />
        </View>
      </SheetCard>
    </View>
  );
}
