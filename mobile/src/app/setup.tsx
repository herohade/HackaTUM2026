/**
 * Local profile setup after "Continue with Google / email" (no design screen;
 * it uses the welcome look). Asks for a name and a home district, then signs in
 * locally. TODO(auth): no Google or email sign-in happens yet; the profile
 * stays on this phone.
 */
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { DistrictPicker } from '@/components/welcome-offline/district-picker';
import type { DistrictId } from '@/features/districts/districts';
import { isSignedIn, MAX_NAME_LENGTH, type SignInMethod } from '@/features/profile/profile';
import { signIn, useProfile } from '@/features/profile/store';
import { checkSetup, parseSignInMethod, type SetupProblems } from '@/features/profile/welcome-setup';
import { colors, radius, space, type } from '@/theme/tokens';

/** Same height as a medium Button. */
const INPUT_HEIGHT = 54;

const NAME_PROBLEM: Record<NonNullable<SetupProblems['name']>, string> = {
  empty: 'Add a name so other players know who you are.',
  'too-long': `Keep it to ${MAX_NAME_LENGTH} characters or fewer.`,
};
const DISTRICT_PROBLEM = 'Pick the district you play for.';

const METHOD_NOTE: Record<SignInMethod, string> = {
  google: 'Google sign-in comes later. For now your profile stays on this phone.',
  email: 'Email sign-in comes later. For now your profile stays on this phone.',
};

/** Leaves for Home without leaving welcome and setup behind in the history. */
function enterApp() {
  if (router.canDismiss()) router.dismissAll();
  router.replace('/');
}

export default function SetupScreen() {
  const params = useLocalSearchParams<{ method?: string }>();
  const method = parseSignInMethod(params.method);
  const profile = useProfile();
  const [name, setName] = useState(() => (isSignedIn(profile) ? profile.name : ''));
  const [district, setDistrict] = useState<DistrictId | undefined>(() => (isSignedIn(profile) ? profile.district : undefined));
  const [triedToSubmit, setTriedToSubmit] = useState(false);
  const submitted = useRef(false);

  if (!method) return <Redirect href="/welcome" />;

  const check = checkSetup({ name, district });
  const problems: SetupProblems = triedToSubmit && !check.ok ? check.problems : {};

  function submit() {
    if (submitted.current || !method) return;
    if (!check.ok) {
      setTriedToSubmit(true);
      const first = check.problems.name ? NAME_PROBLEM[check.problems.name] : DISTRICT_PROBLEM;
      AccessibilityInfo.announceForAccessibility(first);
      return;
    }
    submitted.current = true;
    signIn({ method, name: check.name, district: check.district });
    enterApp();
  }

  return (
    <Screen tone="night" scroll>
      <ScreenHeader night backLabel="Back" />
      <View style={{ gap: space.sm }}>
        <Text accessibilityRole="header" style={[type.hero, { color: colors.inverse }]}>
          Set up your profile
        </Text>
        <Text style={[type.lead, { color: colors.onNightMuted }]}>Your name and team are what other players see.</Text>
      </View>

      <Field label="Your name" hint="A first name or nickname is enough." problem={problems.name && NAME_PROBLEM[problems.name]}>
        <TextInput
          value={name}
          onChangeText={setName}
          accessibilityLabel="Your name"
          accessibilityHint="A first name or nickname is enough"
          placeholder="First name or nickname"
          placeholderTextColor={colors.muted}
          maxLength={MAX_NAME_LENGTH}
          autoCapitalize="words"
          autoCorrect={false}
          autoComplete="nickname"
          textContentType="nickname"
          returnKeyType="done"
          submitBehavior="blurAndSubmit"
          selectionColor={colors.primary}
          style={{
            minHeight: INPUT_HEIGHT,
            borderRadius: radius.xl,
            borderCurve: 'continuous',
            borderWidth: 2,
            borderColor: problems.name ? colors.coral : colors.card,
            backgroundColor: colors.card,
            paddingHorizontal: space.lg,
            fontFamily: type.lead.fontFamily,
            fontSize: type.lead.fontSize,
            color: colors.text,
          }}
        />
      </Field>

      <Field label="Your home district" hint="You score for this team." problem={problems.district && DISTRICT_PROBLEM}>
        <DistrictPicker value={district} onChange={setDistrict} accessibilityLabel="Your home district" />
      </Field>

      <Text style={[type.caption, { color: colors.onNightMuted }]}>{METHOD_NOTE[method]}</Text>

      <Button label="Start playing" variant="orange" size="lg" onPress={submit} style={{ marginTop: 'auto' }} />
    </Screen>
  );
}

type FieldProps = { label: string; hint: string; problem?: string; children: ReactNode };

function Field({ label, hint, problem, children }: FieldProps) {
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ gap: space.xxs }}>
        <Text style={[type.label, { color: colors.inverse }]}>{label}</Text>
        <Text style={[type.caption, { color: colors.onNightMuted }]}>{hint}</Text>
      </View>
      {children}
      {problem ? (
        <Text accessibilityLiveRegion="polite" style={[type.caption, { color: colors.coralSoft }]}>
          {problem}
        </Text>
      ) : null}
    </View>
  );
}
