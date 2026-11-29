/**
 * Design "24 Reset password" (ResetPassword.dc.html), from Log in's "Forgot
 * your password?". The form, then "Check your inbox", which on purpose never
 * says whether the account exists.
 *
 * TODO(auth): no email is sent. The server has email accounts
 * (features/auth/session.ts) but no reset route or mail sending yet. The sent
 * state says so in small print.
 */
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { AccessibilityInfo, Text, View } from 'react-native';

import { SentEnvelopeArt, SwingingKeyArt } from '@/components/auth/auth-art';
import { AuthField } from '@/components/auth/auth-field';
import { ScreenWithFooter } from '@/components/auth/screen-with-footer';
import { Button } from '@/components/button';
import { BackButton } from '@/components/screen-header';
import { TextLink } from '@/components/welcome-offline/text-link';
import { checkEmail, MAX_EMAIL_LENGTH } from '@/features/auth/validation';
import { type Key, useT } from '@/features/i18n';
import { colors, fonts, radius, space, type } from '@/theme/tokens';

const EMAIL_PROBLEM = {
  empty: 'login.emailEmpty',
  format: 'auth.emailFormat',
  'too-long': 'auth.emailTooLong',
} as const satisfies Record<string, Key>;

/** Back to Log in, which opened this screen (or a fresh one if it didn't). */
const backToLogIn = () => router.dismissTo('/login');

type Step = { kind: 'form' } | { kind: 'sent'; email: string };

export default function ResetPasswordScreen() {
  const [step, setStep] = useState<Step>({ kind: 'form' });
  const [email, setEmail] = useState('');
  return step.kind === 'form' ? (
    <ResetForm email={email} onChangeEmail={setEmail} onSent={(sentTo) => setStep({ kind: 'sent', email: sentTo })} />
  ) : (
    <ResetSent email={step.email} onAgain={() => setStep({ kind: 'form' })} />
  );
}

/** Both steps: back to Log in on top, the step's actions pinned above the navigation bar. */
function ResetFrame({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  const t = useT();
  return (
    <ScreenWithFooter footer={footer}>
      <BackButton label={t('reset.backToLogIn')} onPress={backToLogIn} />
      {children}
    </ScreenWithFooter>
  );
}

type FormProps = { email: string; onChangeEmail: (email: string) => void; onSent: (email: string) => void };

function ResetForm({ email, onChangeEmail, onSent }: FormProps) {
  const t = useT();
  const [problem, setProblem] = useState<string | undefined>(undefined);

  function send() {
    const check = checkEmail(email);
    if (!check.ok) {
      setProblem(t(EMAIL_PROBLEM[check.reason]));
      AccessibilityInfo.announceForAccessibility(t(EMAIL_PROBLEM[check.reason]));
      return;
    }
    // TODO(auth): ask the server to email a reset link valid for 30 minutes.
    onSent(check.email);
  }

  const footer = (
    <>
      <Button label={t('reset.send')} size="lg" onPress={send} />
      <TextLink tone="light" label={t('reset.remember')} onPress={backToLogIn} />
    </>
  );

  return (
    <ResetFrame footer={footer}>
      <SwingingKeyArt />
      <View style={{ gap: space.tight }}>
        <Text accessibilityRole="header" style={[type.headline, { color: colors.text }]}>
          {t('login.forgot')}
        </Text>
        <Text style={[type.body, { color: colors.body }]}>{t('reset.text')}</Text>
      </View>
      <AuthField
        label={t('auth.email')}
        placeholder={t('auth.emailPlaceholder')}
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
    </ResetFrame>
  );
}

function ResetSent({ email, onAgain }: { email: string; onAgain: () => void }) {
  const t = useT();
  const footer = (
    <>
      <Button label={t('reset.backToLogIn')} size="lg" onPress={backToLogIn} />
      <Button label={t('reset.otherEmail')} variant="outline" size="sm" onPress={onAgain} style={{ minHeight: 48, borderRadius: radius.xl }} />
    </>
  );

  return (
    <ResetFrame footer={footer}>
      <SentEnvelopeArt />
      <View style={{ gap: space.tight }}>
        <Text accessibilityRole="header" style={[type.headline, { color: colors.text }]}>
          {t('reset.inbox')}
        </Text>
        <Text style={[type.body, { color: colors.body }]}>
          {t('reset.sentBefore')}
          <Text style={{ fontFamily: fonts.bodyHeavy, color: colors.text }}>{email}</Text>
          {t('reset.sentAfter')}
        </Text>
      </View>
      <View style={{ borderRadius: radius.lg, backgroundColor: colors.orangeSoft, paddingVertical: space.md, paddingHorizontal: space.lg }}>
        <Text style={[type.chip, { fontFamily: fonts.bodyBold, color: colors.onOrangeSoft }]}>
          {t('reset.spam')}
        </Text>
      </View>
      <Text style={[type.caption, { color: colors.muted, textAlign: 'center' }]}>
        {t('reset.demo')}
      </Text>
    </ResetFrame>
  );
}
