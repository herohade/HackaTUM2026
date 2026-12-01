/**
 * "Delete my account and data", from the profile. Says what goes, asks for the
 * password, and deletes the account on the server (POST /me/delete). Only with
 * the backend and signed in: a guest and the demo have no account on a server,
 * and the profile explains that instead of opening this screen.
 */
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { PasswordField } from '@/components/auth/password-field';
import { ScreenWithFooter } from '@/components/auth/screen-with-footer';
import { Button } from '@/components/button';
import { ScreenHeader } from '@/components/screen-header';
import { deleteAccount, type DeleteAccountResult } from '@/features/auth/session';
import { MAX_PASSWORD_LENGTH } from '@/features/auth/validation';
import { useCommunity } from '@/features/community/store';
import { useT, type Key } from '@/features/i18n';
import { isSignedIn } from '@/features/profile/profile';
import { useProfile } from '@/features/profile/store';
import { colors, space, type } from '@/theme/tokens';

const PROBLEM: Record<Extract<DeleteAccountResult, { ok: false }>['reason'], Key> = {
  'wrong-password': 'delete.wrongPassword',
  'rate-limited': 'delete.rateLimited',
  unavailable: 'delete.unavailable',
};

export default function DeleteAccountScreen() {
  const t = useT();
  const profile = useProfile();
  const { backend } = useCommunity();
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<Key | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [done, setDone] = useState(false);

  // Deleted: the profile is a guest's again, and "back" must not return here.
  if (done) return <Redirect href="/welcome" />;
  if (!isSignedIn(profile) || backend === 'off') return <Redirect href="/profile" />;

  const submit = async () => {
    if (deleting) return;
    if (!password) {
      setProblem('delete.passwordMissing');
      return;
    }
    setDeleting(true);
    setProblem(null);
    const result = await deleteAccount(password);
    setDeleting(false);
    if (result.ok) setDone(true);
    else setProblem(PROBLEM[result.reason]);
  };

  return (
    <ScreenWithFooter
      contentStyle={{ gap: space.lg }}
      footer={
        <>
          <Button
            label={deleting ? t('delete.deleting') : t('delete.confirm')}
            variant="danger"
            size="lg"
            disabled={deleting}
            onPress={() => void submit()}
            style={{ borderRadius: 22 }}
          />
          <Button label={t('common.cancel')} variant="outline" disabled={deleting} onPress={() => router.back()} />
        </>
      }
    >
      <View style={{ marginTop: -space.md }}>
        <ScreenHeader title={t('delete.title')} backLabel={t('edit.back')} />
      </View>

      <View style={{ gap: space.sm }}>
        <Text style={[type.label, { color: colors.text }]}>{t('delete.what')}</Text>
        <Text style={[type.caption, { color: colors.body }]}>{t('delete.others')}</Text>
        <Text style={[type.caption, { color: colors.danger }]}>{t('delete.forGood')}</Text>
      </View>

      <PasswordField
        label={t('auth.password')}
        placeholder={t('delete.passwordHint')}
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          setProblem(null);
        }}
        maxLength={MAX_PASSWORD_LENGTH}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
        problem={problem ? t(problem) : undefined}
      />
    </ScreenWithFooter>
  );
}
