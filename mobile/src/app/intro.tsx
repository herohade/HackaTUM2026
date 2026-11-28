/**
 * Kindl's intro, designs "1–3 Onboarding" (Main, OnboardingKindl and
 * Onboarding3.dc.html): three slides a guest sees once, before Welcome.
 * Home and Ranks send a guest here until the intro has been seen
 * (components/auth/account-gate.tsx); "Skip" and "Get started" go on to Welcome.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { ScreenWithFooter } from '@/components/auth/screen-with-footer';
import { Button } from '@/components/button';
import { Kindl, type KindlPose } from '@/components/kindl/kindl';
import { BackButton } from '@/components/screen-header';
import { TextLink } from '@/components/welcome-offline/text-link';
import { markIntroSeen } from '@/features/auth/intro';
import { colors, radius, space, type } from '@/theme/tokens';

const SLIDES: readonly { pose: KindlPose; title: string; text: string }[] = [
  { pose: 'hello', title: "Servus! I'm Kindl.", text: 'Your play buddy in Munich.' },
  { pose: 'point', title: 'Find a free table or hoop', text: "See who's playing near you." },
  { pose: 'jump', title: 'Play, meet, score together', text: 'Coins for you. Points for your spot.' },
];

/** The design draws Kindl 250 wide in a 300 circle. */
const KINDL_SIZE = 250;
const HALO = 300;
const DOT = 10;
const DOT_ACTIVE_WIDTH = 28;
/** The design's button is 60 tall with 22 corners. */
const BUTTON = { minHeight: 60, borderRadius: 22 } as const;

function toWelcome() {
  markIntroSeen();
  router.replace('/welcome');
}

export default function IntroScreen() {
  const [step, setStep] = useState(0);
  const slide = SLIDES[step];
  const last = step === SLIDES.length - 1;

  return (
    <ScreenWithFooter
      tone="night"
      gutter={space.xl}
      contentStyle={{ gap: space.lg }}
      footer={
        <View style={{ gap: space.lg }}>
          <StepDots step={step} />
          <Button
            label={last ? 'Get started' : 'Next'}
            variant="orange"
            size="lg"
            style={BUTTON}
            onPress={last ? toWelcome : () => setStep(step + 1)}
          />
        </View>
      }
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 46, marginTop: -space.md }}>
        {step > 0 ? <BackButton onPress={() => setStep(step - 1)} night /> : <View />}
        <TextLink tone="night" label="Skip" accessibilityHint="Goes to log in and sign up" onPress={toWelcome} />
      </View>

      <View style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', minHeight: HALO }}>
        <View
          aria-hidden
          style={{ position: 'absolute', width: HALO, height: HALO, borderRadius: HALO / 2, backgroundColor: colors.nightRaised }}
        />
        {/* Keyed so each slide's animation starts fresh. */}
        <Kindl key={slide.pose} pose={slide.pose} size={KINDL_SIZE} />
      </View>

      <View style={{ gap: space.sm }}>
        <Text accessibilityRole="header" style={[type.titleLarge, { fontSize: 32, lineHeight: 35, color: colors.inverse, textAlign: 'center' }]}>
          {slide.title}
        </Text>
        <Text style={[type.lead, { fontSize: 18, color: colors.onNightMuted, textAlign: 'center' }]}>{slide.text}</Text>
      </View>
    </ScreenWithFooter>
  );
}

function StepDots({ step }: { step: number }) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Step ${step + 1} of ${SLIDES.length}`}
      style={{ flexDirection: 'row', alignSelf: 'center', gap: space.sm }}
    >
      {SLIDES.map((s, i) => (
        <View
          key={s.pose}
          style={{
            width: i === step ? DOT_ACTIVE_WIDTH : DOT,
            height: DOT,
            borderRadius: radius.pill,
            backgroundColor: i === step ? colors.orange : colors.nightDot,
          }}
        />
      ))}
    </View>
  );
}
