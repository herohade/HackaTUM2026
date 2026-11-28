/** Moves between the sign-in screens and into the app. */
import { router } from 'expo-router';
import { Alert } from 'react-native';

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
  const title = 'Google sign-in is coming soon';
  const message = 'It isn’t available in this version of the app yet. Use your email for now.';
  if (!onEmail) {
    Alert.alert(title, message);
    return;
  }
  Alert.alert(title, message, [
    { text: 'Not now', style: 'cancel' },
    { text: 'Continue with email', onPress: onEmail },
  ]);
}
