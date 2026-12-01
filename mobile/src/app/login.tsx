/**
 * Design "22 Log in with email" (Login.dc.html), opened by Welcome's
 * "Log in" and by "Log in to play". Logs in on the server, or with
 * a local account in demo mode (features/auth/session.ts). An account that
 * already picked its home spot goes straight home; otherwise onboarding
 * continues with Kindl.
 */
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import { AccessibilityInfo, Text, View, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LoginHeaderArt } from '@/components/auth/auth-art';
import { AuthField } from '@/components/auth/auth-field';
import { FooterLink } from '@/components/auth/footer-link';
import { enterApp, explainGoogleSignIn } from '@/components/auth/navigation';
import { OrDivider } from '@/components/auth/or-divider';
import { PasswordField } from '@/components/auth/password-field';
import { Button } from '@/components/button';
import { MAX_CONTENT_WIDTH, Screen } from '@/components/screen';
import { BrandLockup } from '@/components/brand';
import { GoogleLogo } from '@/components/google-logo';
import { TextLink } from '@/components/welcome-offline/text-link';
import { signInWithAccount, startEmailOnboarding } from '@/features/auth/onboarding';
import { logIn, type LogInResult } from '@/features/auth/session';
import { checkEmail, MAX_EMAIL_LENGTH, MAX_PASSWORD_LENGTH } from '@/features/auth/validation';
import { type Key, t, useT } from '@/features/i18n';
import { colors, space, type } from '@/theme/tokens';

/** The design's dark header is 210 tall below the status bar, with 36 pt bottom corners. */
const HEADER_HEIGHT = 210;
const HEADER_RADIUS = 36;

type Problems = { email?: string; password?: string; form?: string };

const EMAIL_PROBLEM = {
  empty: 'login.emailEmpty',
  format: 'auth.emailFormat',
  'too-long': 'auth.emailTooLong',
} as const satisfies Record<string, Key>;

function problemFor(result: Exclude<LogInResult, { ok: true }>): string {
  switch (result.reason) {
    case 'locked':
      return t('auth.locked', { count: result.secondsLeft });
    case 'rate-limited':
      return t('auth.rateLimited');
    case 'unavailable':
      return t('auth.unavailable');
    case 'mismatch':
      return t('login.mismatch');
  }
}

/** Where a successful log-in goes: home if onboarding is done, else Kindl's intro. */
function afterLogIn(result: Extract<LogInResult, { ok: true }>) {
  const { account } = result;
  if (account.home) {
    signInWithAccount({ ...account, home: account.home });
    enterApp();
    return;
  }
  startEmailOnboarding(account);
  router.replace('/onboarding/mascot');
}

export default function LoginScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problems, setProblems] = useState<Problems>({});
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<TextInputInstance>(null);

  async function submit() {
    if (busy) return;
    const emailCheck = checkEmail(email);
    const next: Problems = {
      email: emailCheck.ok ? undefined : t(EMAIL_PROBLEM[emailCheck.reason]),
      password: password.length === 0 ? t('login.passwordEmpty') : undefined,
    };
    if (next.email || next.password) {
      setProblems(next);
      AccessibilityInfo.announceForAccessibility(next.email ?? next.password ?? '');
      return;
    }
    setBusy(true);
    const result = await logIn(email, password);
    setBusy(false);
    if (result.ok) {
      afterLogIn(result);
      return;
    }
    const form = problemFor(result);
    setProblems({ form });
    AccessibilityInfo.announceForAccessibility(form);
  }

  return (
    <Screen padded={false} scroll contentStyle={{ gap: 0 }}>
      <Stack.Screen options={{ contentStyle: { backgroundColor: colors.bg } }} />
      {/* Light icons over the dark header; mounted after Screen's own, so it wins. */}
      <StatusBar style="light" />
      <View
        style={{
          height: HEADER_HEIGHT + insets.top,
          paddingTop: insets.top + space.frame,
          paddingHorizontal: space.gutter,
          backgroundColor: colors.night,
          borderBottomLeftRadius: HEADER_RADIUS,
          borderBottomRightRadius: HEADER_RADIUS,
          overflow: 'hidden',
        }}
      >
        <LoginHeaderArt top={insets.top} />
        {/* No back arrow: Welcome isn't a step to return to; "Create an account" is below. */}
        <View style={{ minHeight: 46, justifyContent: 'center' }}>
          <BrandLockup size={22} tone="onDark" />
        </View>
        <Text accessibilityRole="header" style={[type.title, { marginTop: space.xl, fontSize: 32, lineHeight: 38, color: colors.inverse }]}>
          {t('login.title')}
        </Text>
        <Text style={[type.body, { marginTop: space.xs, color: colors.onNightMuted }]}>{t('login.subtitle')}</Text>
      </View>

      <View
        style={{
          flexGrow: 1,
          width: '100%',
          maxWidth: MAX_CONTENT_WIDTH,
          alignSelf: 'center',
          paddingTop: space.xl,
          paddingHorizontal: space.gutter,
          paddingBottom: space.airy + insets.bottom,
          gap: space.lg,
        }}
      >
        <AuthField
          label={t('auth.email')}
          placeholder={t('auth.emailPlaceholder')}
          value={email}
          onChangeText={setEmail}
          maxLength={MAX_EMAIL_LENGTH}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
          problem={problems.email}
        />
        <View>
          <PasswordField
            ref={passwordRef}
            label={t('auth.password')}
            placeholder={t('login.passwordPlaceholder')}
            value={password}
            onChangeText={setPassword}
            maxLength={MAX_PASSWORD_LENGTH}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={() => void submit()}
            problem={problems.password}
          />
          <View style={{ alignSelf: 'flex-end' }}>
            <TextLink tone="light" label={t('login.forgot')} onPress={() => router.push('/reset-password')} />
          </View>
        </View>

        {problems.form ? (
          <Text accessibilityLiveRegion="polite" style={[type.label, { color: colors.danger }]}>
            {problems.form}
          </Text>
        ) : null}

        <Button label={busy ? t('login.busy') : t('common.logIn')} size="lg" disabled={busy} onPress={() => void submit()} />
        <OrDivider />
        <Button
          label={t('login.google')}
          variant="card"
          depth={4}
          leading={<GoogleLogo />}
          accessibilityHint={t('login.googleHint')}
          onPress={() => explainGoogleSignIn()}
        />

        <View style={{ marginTop: 'auto' }}>
          <FooterLink prompt={t('login.newHere')} label={t('account.create')} onPress={() => router.push('/signup')} />
        </View>
      </View>
    </Screen>
  );
}
