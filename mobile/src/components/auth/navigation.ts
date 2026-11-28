/** Moves between the sign-in screens and into the app. */
import { router } from 'expo-router';

import { startGoogleOnboarding } from '@/features/auth/onboarding';

/** Leaves for Home without leaving Welcome, Log in and onboarding behind in the history. */
export function enterApp() {
  if (router.canDismiss()) router.dismissAll();
  router.replace('/');
}

/** "Continue with Google" on Welcome and Log in. TODO(auth): no Google sign-in yet; onboarding asks for a name. */
export function continueWithGoogle() {
  startGoogleOnboarding();
  router.push('/onboarding/kindl');
}
