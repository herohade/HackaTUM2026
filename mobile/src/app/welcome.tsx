/**
 * Design "1 Welcome and sign in" (Main.dc.html). Shown while the profile is
 * new: the tabs layout redirects here until you sign in or choose to browse.
 * TODO(auth): both "Continue with …" buttons lead to a local profile setup.
 */
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { MAX_CONTENT_WIDTH, Screen } from '@/components/screen';
import { TextLink } from '@/components/welcome-offline/text-link';
import { WelcomeArt } from '@/components/welcome-offline/welcome-art';
import { startBrowsing } from '@/features/profile/store';
import { colors, fonts, space, type } from '@/theme/tokens';

/** The design's 28 pt side and bottom padding on this screen. */
const PADDING = space.xl + space.xs;
/** The design draws "Continue with Google" 58 tall, between Button's md (54) and lg (60). */
const GOOGLE_BUTTON_HEIGHT = 58;
/** 0.08 em on the 15 pt eyebrow. */
const EYEBROW_TRACKING = 1.2;

function browse() {
  startBrowsing();
  // dismissTo, not replace: after signing out the tabs are still underneath, and
  // replace would stack a second copy of them. On first run it replaces welcome.
  router.dismissTo('/map');
}

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  return (
    <Screen tone="night" padded={false} scroll contentStyle={{ gap: 0 }}>
      <WelcomeArt style={{ marginTop: insets.top }} />
      <View
        style={{
          width: '100%',
          maxWidth: MAX_CONTENT_WIDTH,
          alignSelf: 'center',
          paddingTop: space.xs,
          paddingHorizontal: PADDING,
          paddingBottom: PADDING + insets.bottom,
          gap: space.cozy,
        }}
      >
        <Text
          style={[
            type.label,
            { fontFamily: fonts.heading, letterSpacing: EYEBROW_TRACKING, textTransform: 'uppercase', color: colors.orangeLight },
          ]}
        >
          Come Play · Munich
        </Text>
        <Text accessibilityRole="header" style={[type.display, { color: colors.inverse }]}>
          Every table has a buddy waiting.
        </Text>
        <Text style={[type.lead, { color: colors.onNightMuted }]}>
          Find a free court near you, meet your neighbours and score for your district.
        </Text>

        <View style={{ marginTop: 'auto', gap: space.md }}>
          <Button
            label="Continue with Google"
            icon="user"
            variant="white"
            accessibilityHint="Sets up your profile on this phone"
            onPress={() => router.push({ pathname: '/setup', params: { method: 'google' } })}
            style={{ minHeight: GOOGLE_BUTTON_HEIGHT }}
          />
          <Button
            label="Continue with email"
            variant="outlineNight"
            accessibilityHint="Sets up your profile on this phone"
            onPress={() => router.push({ pathname: '/setup', params: { method: 'email' } })}
          />
          <TextLink tone="night" label="Just look at the map first" accessibilityHint="No account needed" onPress={browse} />
        </View>
      </View>
    </Screen>
  );
}
