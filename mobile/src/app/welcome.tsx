/**
 * Design "4 Welcome" (Welcome.dc.html), after Kindl's intro (intro.tsx). The app opens here for a
 * guest: Home and Ranks redirect here (components/auth/account-gate.tsx), and
 * signing out lands here. The Meetball lockup sits top left; "Log in" and
 * "Register" open their screens, and "Just look at the map first" opens the
 * map as a guest (no tab bar, a back button to here).
 */
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandLockup } from '@/components/brand';
import { Button } from '@/components/button';
import { MAX_CONTENT_WIDTH, Screen } from '@/components/screen';
import { TextLink } from '@/components/welcome-offline/text-link';
import { WelcomeArt } from '@/components/welcome-offline/welcome-art';
import { useT } from '@/features/i18n';
import { startBrowsing } from '@/features/profile/store';
import { colors, space, type } from '@/theme/tokens';

/** The design's 28 pt side and bottom padding on this screen. */
const PADDING = space.xl + space.xs;
/** The Meetball lockup, top left. */
const LOCKUP_SIZE = 26;
/** Space the lockup takes above the art: its line height plus a gap. */
const LOCKUP_ROOM = Math.round(LOCKUP_SIZE * 1.15) + space.md + space.sm;
/** The design draws the first button 58 tall, between Button's md (54) and lg (60). */
const FIRST_BUTTON_HEIGHT = 58;

const toLogIn = () => router.push('/login');
const toRegister = () => router.push('/signup');

function browse() {
  startBrowsing();
  // dismissTo, not replace: after signing out the tabs are still underneath, and
  // replace would stack a second copy of them. On first run it replaces welcome.
  router.dismissTo('/map');
}

export default function WelcomeScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const column = { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: PADDING } as const;
  return (
    <Screen tone="night" padded={false} scroll contentStyle={{ gap: 0 }}>
      <WelcomeArt style={{ marginTop: insets.top + LOCKUP_ROOM }} />
      <View style={[column, { paddingTop: space.xs, paddingBottom: PADDING + insets.bottom, gap: space.cozy }]}>
        <Text accessibilityRole="header" style={[type.display, { color: colors.inverse, textAlign: 'center' }]}>
          {t('welcome.title')}
        </Text>
        <Text style={[type.lead, { color: colors.onNightMuted, textAlign: 'center' }]}>
          {t('welcome.text')}
        </Text>

        <View style={{ marginTop: 'auto', gap: space.md }}>
          <Button
            label={t('common.logIn')}
            variant="white"
            accessibilityHint={t('welcome.logInHint')}
            onPress={toLogIn}
            style={{ minHeight: FIRST_BUTTON_HEIGHT }}
          />
          <Button label={t('welcome.register')} variant="outlineNight" accessibilityHint={t('welcome.registerHint')} onPress={toRegister} />
          <TextLink tone="night" label={t('welcome.browse')} accessibilityHint={t('welcome.browseHint')} onPress={browse} />
        </View>
      </View>
      {/*
        Drawn last, over the art: the art's background circles are drawn outside
        its frame and covered the lockup even with zIndex on Android.
      */}
      <View pointerEvents="box-none" style={[column, { position: 'absolute', top: insets.top + space.md, left: 0, right: 0 }]}>
        <BrandLockup size={LOCKUP_SIZE} tone="onDark" />
      </View>
    </Screen>
  );
}
