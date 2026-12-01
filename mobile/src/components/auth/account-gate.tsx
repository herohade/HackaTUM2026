/**
 * Home and Ranks are about you, so they need an account: a guest goes to
 * Kindl's intro the first time and to Welcome after that (log in, sign up, or back to the map), someone halfway through
 * onboarding back to Kindl's intro. While a saved session is being checked
 * at start-up, nothing shows yet, so a logged-in player never sees Welcome flash.
 */
import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';

import { hasSeenIntro } from '@/features/auth/intro';
import { useOnboardingDraft } from '@/features/auth/onboarding';
import { useRestoringSession } from '@/features/auth/session';
import { isSignedIn } from '@/features/profile/profile';
import { useProfile } from '@/features/profile/store';

export function AccountGate({ children }: { children: ReactNode }) {
  const profile = useProfile();
  const restoring = useRestoringSession();
  const draft = useOnboardingDraft();
  if (isSignedIn(profile)) return children;
  if (restoring) return null;
  if (draft) return <Redirect href="/onboarding/mascot" />;
  return <Redirect href={hasSeenIntro() ? '/welcome' : '/intro'} />;
}
