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
import { MAX_ACCOUNTS_PER_PHONE } from '@/features/auth/accounts';
import { startEmailOnboarding } from '@/features/auth/onboarding';
import { signUp, type SignUpResult } from '@/features/auth/session';
import { checkSignUp, MAX_EMAIL_LENGTH, MAX_PASSWORD_LENGTH, type SignUpProblems } from '@/features/auth/validation';
import { t, useT } from '@/features/i18n';
import { serverMessage } from '@/features/i18n/server-errors';
import { MAX_NAME_LENGTH } from '@/features/profile/profile';
import { colors, space, type } from '@/theme/tokens';

/** Read when shown, so the text follows the app language. */
const PROBLEM_TEXT = {
  name: { empty: () => t('signup.nameEmpty'), 'too-long': () => t('signup.tooLong', { count: MAX_NAME_LENGTH }) },
  email: {
    empty: () => t('signup.emailEmpty'),
    format: () => t('auth.emailFormat'),
    'too-long': () => t('auth.emailTooLong'),
  },
  password: { weak: () => t('signup.passwordWeak'), 'too-long': () => t('signup.tooLong', { count: MAX_PASSWORD_LENGTH }) },
  consent: { missing: () => t('signup.consentMissing') },
} as const;

function createProblemFor(result: Exclude<SignUpResult, { ok: true }>): string {
  switch (result.reason) {
    case 'exists':
      return t('signup.exists');
    case 'full':
      return t('signup.full', { count: MAX_ACCOUNTS_PER_PHONE });
    case 'rejected':
      return serverMessage(result.message);
    case 'rate-limited':
      return t('auth.rateLimited');
    case 'unavailable':
      return t('auth.unavailable');
  }
}

type Texts = { name?: string; email?: string; password?: string; consent?: string };

function textsFor(problems: SignUpProblems): Texts {
  return {
    name: problems.name && PROBLEM_TEXT.name[problems.name](),
    email: problems.email && PROBLEM_TEXT.email[problems.email](),
    password: problems.password && PROBLEM_TEXT.password[problems.password](),
    consent: problems.consent && PROBLEM_TEXT.consent[problems.consent](),
  };
}

export default function SignUpScreen() {
  const t = useT();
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
    router.replace('/onboarding/mascot');
  }

  const footer = (
    <>
      {createProblem ? (
        <Text accessibilityLiveRegion="polite" style={[type.label, { color: colors.danger }]}>
          {createProblem}
        </Text>
      ) : null}
      <Button label={busy ? t('signup.busy') : t('signup.create')} size="lg" disabled={busy} onPress={() => void submit()} />
      <FooterLink prompt={t('signup.alreadyPlaying')} label={t('common.logIn')} onPress={() => router.dismissTo('/login')} />
    </>
  );

  return (
    <ScreenWithFooter footer={footer} contentStyle={{ gap: space.cozy }}>
      {/* No back arrow: Welcome isn't a step to return to; "Log in" is below. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 46 }}>
        <StepProgress step={1} />
      </View>

      <View style={{ gap: space.xs }}>
        <BrandLockup size={22} tone="onLight" />
        <Text accessibilityRole="header" style={[type.headline, { color: colors.text }]}>
          {t('signup.title')}
        </Text>
        <Text style={[type.body, { color: colors.body }]}>{t('signup.subtitle')}</Text>
      </View>

      <AuthField
        label={t('auth.nameLabel')}
        placeholder={t('auth.namePlaceholder')}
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
        label={t('auth.email')}
        placeholder={t('auth.emailPlaceholder')}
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
          label={t('auth.password')}
          placeholder={t('signup.passwordPlaceholder')}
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
