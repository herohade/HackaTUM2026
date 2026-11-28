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
import { colors, space, type } from '@/theme/tokens';

/** The design's dark header is 210 tall below the status bar, with 36 pt bottom corners. */
const HEADER_HEIGHT = 210;
const HEADER_RADIUS = 36;

type Problems = { email?: string; password?: string; form?: string };

const EMAIL_PROBLEM = {
  empty: 'Enter the email you signed up with.',
  format: 'That doesn’t look like an email address.',
  'too-long': 'That email address is too long.',
} as const;

function problemFor(result: Exclude<LogInResult, { ok: true }>): string {
  switch (result.reason) {
    case 'locked':
      return `Too many tries. Wait ${result.secondsLeft} seconds, then try again.`;
    case 'rate-limited':
      return 'Too many tries. Wait a minute, then try again.';
    case 'unavailable':
      return 'Couldn’t reach Meetball. Check your connection and try again.';
    case 'mismatch':
      return 'That email and password don’t match an account.';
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
  router.replace('/onboarding/kindl');
}

export default function LoginScreen() {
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
      email: emailCheck.ok ? undefined : EMAIL_PROBLEM[emailCheck.reason],
      password: password.length === 0 ? 'Enter your password.' : undefined,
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
          Welcome back!
        </Text>
        <Text style={[type.body, { marginTop: space.xs, color: colors.onNightMuted }]}>Your spot has missed you.</Text>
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
          label="Email"
          placeholder="you@example.com"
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
            label="Password"
            placeholder="Your password"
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
            <TextLink tone="light" label="Forgot your password?" onPress={() => router.push('/reset-password')} />
          </View>
        </View>

        {problems.form ? (
          <Text accessibilityLiveRegion="polite" style={[type.label, { color: colors.danger }]}>
            {problems.form}
          </Text>
        ) : null}

        <Button label={busy ? 'Logging in…' : 'Log in'} size="lg" disabled={busy} onPress={() => void submit()} />
        <OrDivider />
        <Button
          label="Continue with Google"
          variant="card"
          depth={4}
          leading={<GoogleLogo />}
          accessibilityHint="Google sign-in isn't available yet"
          onPress={() => explainGoogleSignIn()}
        />

        <View style={{ marginTop: 'auto' }}>
          <FooterLink prompt="New here?" label="Create an account" onPress={() => router.push('/signup')} />
        </View>
      </View>
    </Screen>
  );
}
