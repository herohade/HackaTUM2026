/**
 * Design "24 Reset password" (ResetPassword.dc.html), from Log in's "Forgot
 * your password?". The form, then "Check your inbox", which on purpose never
 * says whether the account exists.
 *
 * TODO(auth): no email is sent; the server has no email accounts yet. The
 * sent state says so in small print.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo, Text, View } from 'react-native';

import { SentEnvelopeArt, SwingingKeyArt } from '@/components/auth/auth-art';
import { AuthField } from '@/components/auth/auth-field';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { BackButton } from '@/components/screen-header';
import { TextLink } from '@/components/welcome-offline/text-link';
import { checkEmail, MAX_EMAIL_LENGTH } from '@/features/auth/validation';
import { colors, fonts, radius, space, type } from '@/theme/tokens';

const EMAIL_PROBLEM = {
  empty: 'Enter the email you signed up with.',
  format: 'That doesn’t look like an email address.',
  'too-long': 'That email address is too long.',
} as const;

/** Back to Log in, which opened this screen (or a fresh one if it didn't). */
const backToLogIn = () => router.dismissTo('/login');

type Step = { kind: 'form' } | { kind: 'sent'; email: string };

export default function ResetPasswordScreen() {
  const [step, setStep] = useState<Step>({ kind: 'form' });
  const [email, setEmail] = useState('');
  return (
    <Screen scroll>
      <BackButton label="Back to log in" onPress={backToLogIn} />
      {step.kind === 'form' ? (
        <ResetForm email={email} onChangeEmail={setEmail} onSent={(sentTo) => setStep({ kind: 'sent', email: sentTo })} />
      ) : (
        <ResetSent email={step.email} onAgain={() => setStep({ kind: 'form' })} />
      )}
    </Screen>
  );
}

type FormProps = { email: string; onChangeEmail: (email: string) => void; onSent: (email: string) => void };

function ResetForm({ email, onChangeEmail, onSent }: FormProps) {
  const [problem, setProblem] = useState<string | undefined>(undefined);

  function send() {
    const check = checkEmail(email);
    if (!check.ok) {
      setProblem(EMAIL_PROBLEM[check.reason]);
      AccessibilityInfo.announceForAccessibility(EMAIL_PROBLEM[check.reason]);
      return;
    }
    // TODO(auth): ask the server to email a reset link valid for 30 minutes.
    onSent(check.email);
  }

  return (
    <View style={{ flexGrow: 1, gap: space.lg }}>
      <SwingingKeyArt />
      <View style={{ gap: space.tight }}>
        <Text accessibilityRole="header" style={[type.headline, { color: colors.text }]}>
          Forgot your password?
        </Text>
        <Text style={[type.body, { color: colors.body }]}>No stress. Tell us your email and we&apos;ll send you a link to set a new one.</Text>
      </View>
      <AuthField
        label="Email"
        placeholder="you@example.com"
        value={email}
        onChangeText={(text) => {
          onChangeEmail(text);
          setProblem(undefined);
        }}
        maxLength={MAX_EMAIL_LENGTH}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="send"
        onSubmitEditing={send}
        problem={problem}
      />
      <View style={{ marginTop: 'auto', gap: space.sm }}>
        <Button label="Send me the link" size="lg" onPress={send} />
        <TextLink tone="light" label="I remember it, back to log in" onPress={backToLogIn} />
      </View>
    </View>
  );
}

function ResetSent({ email, onAgain }: { email: string; onAgain: () => void }) {
  return (
    <View style={{ flexGrow: 1, gap: space.lg }}>
      <SentEnvelopeArt />
      <View style={{ gap: space.tight }}>
        <Text accessibilityRole="header" style={[type.headline, { color: colors.text }]}>
          Check your inbox
        </Text>
        <Text style={[type.body, { color: colors.body }]}>
          If there&apos;s an account for <Text style={{ fontFamily: fonts.bodyHeavy, color: colors.text }}>{email}</Text>, a link is
          on its way. It works for 30 minutes.
        </Text>
      </View>
      <View style={{ borderRadius: radius.lg, backgroundColor: colors.orangeSoft, paddingVertical: space.md, paddingHorizontal: space.lg }}>
        <Text style={[type.chip, { fontFamily: fonts.bodyBold, color: colors.onOrangeSoft }]}>
          Nothing after a few minutes? Look in your spam folder, or check the address for typos.
        </Text>
      </View>
      <View style={{ marginTop: 'auto', gap: space.sm }}>
        <Button label="Back to log in" size="lg" onPress={backToLogIn} />
        <Button label="Use a different email" variant="outline" size="sm" onPress={onAgain} style={{ minHeight: 48, borderRadius: radius.xl }} />
        <Text style={[type.caption, { color: colors.muted, textAlign: 'center' }]}>
          This demo doesn&apos;t send emails yet: accounts live on this phone, so no reset link will arrive.
        </Text>
      </View>
    </View>
  );
}
