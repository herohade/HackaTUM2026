/** Moves between the sign-in screens and into the app. */
import { router } from 'expo-router';
import { Alert } from 'react-native';
import { t } from '@/features/i18n';

/** Leaves for Home without leaving Welcome, Log in and onboarding behind in the history. */
export function enterApp() {
  if (router.canDismiss()) router.dismissAll();
  router.replace('/');
}

/**
 * "Continue with Google" on Welcome and Log in. TODO(auth): this build has no
 * Google OAuth client, so it says so and points to email. `onEmail` opens the
 * email log-in; Log in leaves it out, since its form is right there.
 */
export function explainGoogleSignIn(onEmail?: () => void) {
  const title = t('google.title');
  const message = t('google.message');
  if (!onEmail) {
    Alert.alert(title, message);
    return;
  }
  Alert.alert(title, message, [
    { text: t('request.notNow'), style: 'cancel' },
    { text: t('google.email'), onPress: onEmail },
  ]);
}
