/**
 * Design "25 Onboarding with Kindl" (OnboardingKindl.dc.html): Kindl says
 * hello and explains the game, between signing in and picking a home spot.
 * Reached from Sign up, and from Log in (or a restored session) when the
 * account hasn't picked a home spot yet. "Pack ma's" pushes Pick your home
 * spot, so its back button returns here.
 */
import { Redirect, router, Stack } from 'expo-router';
import { Text, View } from 'react-native';

import { ScreenWithFooter } from '@/components/auth/screen-with-footer';
import { Button } from '@/components/button';
import { Kindl } from '@/components/kindl/kindl';
import { PopIn } from '@/components/motion';
import { TextLink } from '@/components/welcome-offline/text-link';
import { useOnboardingDraft } from '@/features/auth/onboarding';
import { chunky, colors, fonts, radius, space, type } from '@/theme/tokens';

/** The design draws Kindl 226 wide on this screen. */
const KINDL_SIZE = 226;
const BUBBLE_TAIL = 18;
/** The design's pink (#FF9CAA, also Aylin's avatar). Not in tokens.ts yet: shared file, to be added by its owner. */
const STEP_PINK = '#FF9CAA';

const STEPS = [
  { text: 'Check in at a free table or hoop near you', bg: colors.orange, fg: colors.text },
  { text: 'Meet a buddy, play, and both tap confirm', bg: colors.mint, fg: colors.onTeal },
  { text: 'Earn coins for you and points for your spot', bg: STEP_PINK, fg: colors.text },
] as const;

const toHomeSpot = () => router.push('/onboarding/home-spot');

export default function OnboardingKindlScreen() {
  const draft = useOnboardingDraft();
  // Opened without signing in first (a reload, a stray link): Home sends a guest on to Welcome.
  if (!draft) return <Redirect href="/" />;

  return (
    <ScreenWithFooter
      tone="night"
      gutter={space.xl}
      contentStyle={{ gap: space.cozy }}
      footer={<Button label="Pack ma's! Let's go" variant="orange" size="lg" onPress={toHomeSpot} />}
    >
      <Stack.Screen options={{ contentStyle: { backgroundColor: colors.night } }} />
      <Circles />

      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: -space.md }}>
        <TextLink tone="night" label="Skip intro" accessibilityHint="Goes to picking your home spot" onPress={toHomeSpot} />
      </View>

      <PopIn delay={200} style={{ alignSelf: 'center' }}>
        <View
          style={{
            borderRadius: radius.xxl,
            backgroundColor: colors.card,
            paddingVertical: space.md,
            paddingHorizontal: space.roomy,
            boxShadow: chunky(5, colors.whiteShadow),
          }}
        >
          <Text style={[type.cta, { color: colors.text }]}>Servus! I&apos;m Kindl.</Text>
          <View
            aria-hidden
            style={{
              position: 'absolute',
              left: '50%',
              bottom: -BUBBLE_TAIL / 2,
              width: BUBBLE_TAIL,
              height: BUBBLE_TAIL,
              marginLeft: -BUBBLE_TAIL / 2,
              backgroundColor: colors.card,
              transform: [{ rotate: '45deg' }],
            }}
          />
        </View>
      </PopIn>

      <View style={{ alignSelf: 'center' }}>
        <Kindl pose="wave" size={KINDL_SIZE} />
      </View>

      <Text accessibilityRole="header" style={[type.titleLarge, { color: colors.inverse, textAlign: 'center' }]}>
        I&apos;ll find you someone to play with
      </Text>

      <View accessibilityRole="list" style={{ gap: space.sm }}>
        {STEPS.map((step, i) => (
          <View
            key={step.text}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.md,
              minHeight: 48,
              paddingVertical: space.sm,
              paddingHorizontal: space.cozy,
              borderRadius: radius.md,
              backgroundColor: colors.nightRaised,
            }}
          >
            <View
              aria-hidden
              style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: step.bg, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ fontFamily: fonts.heading, fontSize: 16, color: step.fg }}>{i + 1}</Text>
            </View>
            <Text style={[type.label, { flex: 1, fontFamily: fonts.bodyBold, color: colors.inverse }]}>{step.text}</Text>
          </View>
        ))}
      </View>
    </ScreenWithFooter>
  );
}

/** The two raised circles behind Kindl. */
function Circles() {
  return (
    <>
      <View
        aria-hidden
        style={{ position: 'absolute', left: -80, top: 150, width: 300, height: 300, borderRadius: 150, backgroundColor: colors.nightRaised }}
      />
      <View
        aria-hidden
        style={{ position: 'absolute', right: -90, top: 40, width: 220, height: 220, borderRadius: 110, backgroundColor: colors.nightRaised }}
      />
    </>
  );
}
