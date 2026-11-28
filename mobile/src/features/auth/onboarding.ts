/**
 * Who is signing in right now, between Welcome / Log in / Sign up and the end
 * of onboarding (Kindl's intro, then Pick your home spot). The profile itself
 * is only created when onboarding finishes, so the tabs keep redirecting to
 * Welcome until then (first-run gating in app/(tabs)/_layout.tsx).
 *
 * TODO(auth): "Continue with Google" signs in to nothing yet; it goes through
 * the same onboarding and asks for a name there, since there's no Google
 * profile to take it from.
 */
import type { DistrictId } from '@/features/districts/districts';
import { saveAccountHome, type LocalAccount } from '@/features/auth/accounts';
import { isSignedIn } from '@/features/profile/profile';
import { getProfile, signIn, updateProfile } from '@/features/profile/store';
import { createStore, useStore } from '@/features/store/create-store';

export type OnboardingDraft =
  | { method: 'google' }
  /** A local email account that hasn't picked a home spot yet. */
  | { method: 'email'; email: string; name: string };

const store = createStore<{
  draft: OnboardingDraft | null;
  /**
   * The local email account behind the signed-in profile, or null for Google.
   * In memory like the profile itself, so a later home-spot change can also
   * reach the saved account.
   */
  accountEmail: string | null;
}>({ draft: null, accountEmail: null });

export function startGoogleOnboarding() {
  store.set({ draft: { method: 'google' } });
}

export function startEmailOnboarding(account: LocalAccount) {
  store.set({ draft: { method: 'email', email: account.email, name: account.name } });
}

export function useOnboardingDraft(): OnboardingDraft | null {
  return useStore(store).draft;
}

/** The name onboarding already knows (email sign-up asks for it), or null when it must ask. */
export function knownName(draft: OnboardingDraft): string | null {
  return draft.method === 'email' ? draft.name : null;
}

/**
 * Ends onboarding: creates the profile on this phone and, for an email
 * account, remembers the home spot with the account. The caller validated the name.
 */
export function finishOnboarding(draft: OnboardingDraft, choice: { name: string; district: DistrictId; homeCourtId?: string }) {
  signIn({ method: draft.method, name: choice.name, district: choice.district });
  if (choice.homeCourtId) updateProfile({ homeCourtId: choice.homeCourtId });
  if (draft.method === 'email') saveAccountHome(draft.email, { district: choice.district, homeCourtId: choice.homeCourtId });
  store.set({ draft: null, accountEmail: draft.method === 'email' ? draft.email : null });
}

/** Log in with an account that already finished onboarding on this phone. */
export function signInWithAccount(account: LocalAccount & { home: NonNullable<LocalAccount['home']> }) {
  signIn({ method: 'email', name: account.name, district: account.home.district });
  if (account.home.homeCourtId) updateProfile({ homeCourtId: account.home.homeCourtId });
  store.set({ draft: null, accountEmail: account.email });
}

/**
 * Changing the home spot later (signed in, from the profile): the district
 * team follows the spot, and an email account remembers it for the next log-in.
 */
export function changeHomeSpot(choice: { district: DistrictId; homeCourtId: string }) {
  const profile = getProfile();
  if (!isSignedIn(profile)) return;
  updateProfile({ district: choice.district, homeCourtId: choice.homeCourtId });
  // signOut (profile store) leaves accountEmail behind; every sign-in resets it, and the method check skips Google.
  const { accountEmail } = store.get();
  if (profile.method === 'email' && accountEmail) saveAccountHome(accountEmail, choice);
}
