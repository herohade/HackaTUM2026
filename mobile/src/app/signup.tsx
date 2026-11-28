/**
 * Design "23 Sign up with email" (SignUp.dc.html), step 1 of onboarding.
 * Creates the account on the server, or a local one in demo mode
 * (features/auth/session.ts), then Kindl's intro and Pick your home spot.
 */
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { AccessibilityInfo, Text, View, type TextInputInstance } from 'react-native';

import { AuthField } from '@/components/auth/auth-field';
import { ConsentCheck } from '@/components/auth/consent-check';
import { FooterLink } from '@/components/auth/footer-link';
import { PasswordStrength } from '@/components/auth/password-strength';
import { ScreenWithFooter } from '@/components/auth/screen-with-footer';
import { StepProgress } from '@/components/auth/step-progress';
import { Button } from '@/components/button';
import { BrandLockup } from '@/components/brand';
import { BackButton } from '@/components/screen-header';
import { MAX_ACCOUNTS_PER_PHONE } from '@/features/auth/accounts';
import { startEmailOnboarding } from '@/features/auth/onboarding';
import { signUp, type SignUpResult } from '@/features/auth/session';
import { checkSignUp, MAX_EMAIL_LENGTH, MAX_PASSWORD_LENGTH, type SignUpProblems } from '@/features/auth/validation';
import { MAX_NAME_LENGTH } from '@/features/profile/profile';
import { colors, space, type } from '@/theme/tokens';

const PROBLEM_TEXT = {
  name: { empty: 'Add a name so buddies know who you are.', 'too-long': `Keep it to ${MAX_NAME_LENGTH} characters or fewer.` },
  email: {
    empty: 'Enter your email.',
    format: 'That doesn’t look like an email address.',
    'too-long': 'That email address is too long.',
  },
  password: { weak: 'Your password needs all three things above.', 'too-long': `Keep it to ${MAX_PASSWORD_LENGTH} characters or fewer.` },
  consent: { missing: 'Tick this to create your account.' },
} as const;

function createProblemFor(result: Exclude<SignUpResult, { ok: true }>): string {
  switch (result.reason) {
    case 'exists':
      return 'There’s already an account for this email. Log in instead.';
    case 'full':
      return `This phone already keeps ${MAX_ACCOUNTS_PER_PHONE} accounts, the most it can.`;
    case 'rejected':
      return result.message;
    case 'rate-limited':
      return 'Too many tries. Wait a minute, then try again.';
    case 'unavailable':
      return 'Couldn’t reach Meetball. Check your connection and try again.';
  }
}

type Texts = { name?: string; email?: string; password?: string; consent?: string };

function textsFor(problems: SignUpProblems): Texts {
  return {
    name: problems.name && PROBLEM_TEXT.name[problems.name],
    email: problems.email && PROBLEM_TEXT.email[problems.email],
    password: problems.password && PROBLEM_TEXT.password[problems.password],
    consent: problems.consent && PROBLEM_TEXT.consent[problems.consent],
  };
}

export default function SignUpScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [triedToSubmit, setTriedToSubmit] = useState(false);
  const [createProblem, setCreateProblem] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  const check = checkSignUp({ name, email, password, consent });
  const texts = triedToSubmit && !check.ok ? textsFor(check.problems) : {};

  async function submit() {
    if (busy) return;
    if (!check.ok) {
      setTriedToSubmit(true);
      const first = Object.values(textsFor(check.problems)).find(Boolean);
      if (first) AccessibilityInfo.announceForAccessibility(first);
      return;
    }
    setBusy(true);
    const result = await signUp(check);
    setBusy(false);
    if (!result.ok) {
      const problem = createProblemFor(result);
      setCreateProblem(problem);
      AccessibilityInfo.announceForAccessibility(problem);
      return;
    }
    startEmailOnboarding(result.account);
    // Replace: going back from Kindl must not land on a form for an account that now exists.
    router.replace('/onboarding/kindl');
  }

  const footer = (
    <>
      {createProblem ? (
        <Text accessibilityLiveRegion="polite" style={[type.label, { color: colors.danger }]}>
          {createProblem}
        </Text>
      ) : null}
      <Button label={busy ? 'Creating your account…' : 'Create my account'} size="lg" disabled={busy} onPress={() => void submit()} />
      <FooterLink prompt="Already playing?" label="Log in" onPress={() => router.dismissTo('/login')} />
    </>
  );

  return (
    <ScreenWithFooter footer={footer} contentStyle={{ gap: space.cozy }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 46 }}>
        <BackButton />
        <StepProgress step={1} />
      </View>

      <View style={{ gap: space.xs }}>
        <BrandLockup size={22} tone="onLight" />
        <Text accessibilityRole="header" style={[type.headline, { color: colors.text }]}>
          Join the game
        </Text>
        <Text style={[type.body, { color: colors.body }]}>One minute, then you&apos;re at the table.</Text>
      </View>

      <AuthField
        label="What should buddies call you?"
        placeholder="First name or nickname"
        value={name}
        onChangeText={setName}
        maxLength={MAX_NAME_LENGTH}
        autoCapitalize="words"
        autoComplete="nickname"
        textContentType="nickname"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => emailRef.current?.focus()}
        problem={texts.name}
      />
      <AuthField
        ref={emailRef}
        label="Email"
        placeholder="you@example.com"
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          setCreateProblem(undefined);
        }}
        maxLength={MAX_EMAIL_LENGTH}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordRef.current?.focus()}
        problem={texts.email}
      />
      <View style={{ gap: space.sm }}>
        <AuthField
          ref={passwordRef}
          label="Password"
          placeholder="Make it a good one"
          value={password}
          onChangeText={setPassword}
          maxLength={MAX_PASSWORD_LENGTH}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="done"
          problem={texts.password}
        />
        <PasswordStrength password={password} />
      </View>

      <ConsentCheck checked={consent} onChange={setConsent} problem={texts.consent} />
    </ScreenWithFooter>
  );
}
