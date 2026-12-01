/**
 * Who is signing in right now, between Log in / Sign up and the end of
 * onboarding (Kindl's intro, then Pick your home spot). The profile itself is
 * only created when onboarding finishes; until then you're a guest on this
 * phone (with the backend the account already exists on the server).
 *
 * The home spot is remembered with the account, so the next log-in skips
 * onboarding: on the server with the backend (POST /me/home), else with the
 * local account (accounts.ts).
 *
 * TODO(auth): "Continue with Google" has no OAuth client yet, so nothing
 * starts the `google` draft; Welcome and Log in explain that instead. When it
 * lands it goes through this same onboarding and asks for a name there.
 */
import { saveAccountHome, type LocalAccount } from '@/features/auth/accounts';
import { backendEnabled, saveHome } from '@/features/community/backend';
import type { Court } from '@/features/courts/osm';
import type { DistrictId } from '@/features/districts/districts';
import { isSignedIn } from '@/features/profile/profile';
import { getProfile, signIn, updateProfile } from '@/features/profile/store';
import { createStore, useStore } from '@/features/store/create-store';

export type OnboardingDraft =
  | { method: 'google' }
  /** An email account that hasn't picked a home spot yet. */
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

export function startEmailOnboarding(account: LocalAccount) {
  store.set({ draft: { method: 'email', email: account.email, name: account.name } });
}

/** Signed out: forgets a half-done onboarding and the account behind the profile. */
export function clearOnboarding() {
  store.set({ draft: null, accountEmail: null });
}

/** The email of the account behind the profile; null for a guest (and for the Google stub). */
export function accountEmail(): string | null {
  return store.get().accountEmail;
}

/**
 * Calls `listener` now and whenever another account (or none) is behind the profile.
 * For what this phone keeps per account, like the wardrobe.
 */
export function watchAccountEmail(listener: (email: string | null) => void) {
  let last = store.get().accountEmail;
  listener(last);
  store.subscribe(() => {
    const next = store.get().accountEmail;
    if (next === last) return;
    last = next;
    listener(next);
  });
}

export function useOnboardingDraft(): OnboardingDraft | null {
  return useStore(store).draft;
}

/** The name onboarding already knows (email sign-up asks for it), or null when it must ask. */
export function knownName(draft: OnboardingDraft): string | null {
  return draft.method === 'email' ? draft.name : null;
}

export type HomeSaveResult = { ok: true } | { ok: false; reason: 'unavailable' };

/** Remembers the home spot with the account. `email` is the local account's; the server knows you by your session. */
async function rememberHome(email: string | null, district: DistrictId, court: Court | undefined): Promise<HomeSaveResult> {
  if (backendEnabled) {
    // The server keeps a home only together with a spot: after "Skip" the next log-in asks again.
    if (!court) return { ok: true };
    try {
      await saveHome(court, district);
      return { ok: true };
    } catch (e) {
      console.warn('Saving the home spot failed:', e);
      return { ok: false, reason: 'unavailable' };
    }
  }
  if (email) saveAccountHome(email, { district, homeCourtId: court?.id });
  return { ok: true };
}

/**
 * Ends onboarding: remembers the home spot with the account, then creates the
 * profile on this phone. Nothing changes when saving fails, so Continue can be
 * tried again. The caller validated the name.
 */
export async function finishOnboarding(
  draft: OnboardingDraft,
  choice: { name: string; district: DistrictId; court?: Court },
): Promise<HomeSaveResult> {
  const email = draft.method === 'email' ? draft.email : null;
  const saved = await rememberHome(email, choice.district, choice.court);
  if (!saved.ok) return saved;
  signIn({ method: draft.method, name: choice.name, district: choice.district });
  if (choice.court) updateProfile({ homeCourtId: choice.court.id });
  store.set({ draft: null, accountEmail: email });
  return saved;
}

/** Log in with an account that already picked its home spot. */
export function signInWithAccount(account: LocalAccount & { home: NonNullable<LocalAccount['home']> }) {
  signIn({ method: 'email', name: account.name, district: account.home.district });
  if (account.home.homeCourtId) updateProfile({ homeCourtId: account.home.homeCourtId });
  if (account.avatarColor) updateProfile({ avatarColor: account.avatarColor });
  store.set({ draft: null, accountEmail: account.email });
}

/**
 * Changing the home spot later (signed in): the district team follows the
 * spot, and the account remembers it for the next log-in.
 */
export async function changeHomeSpot(choice: { district: DistrictId; court: Court }): Promise<HomeSaveResult> {
  const profile = getProfile();
  // Only reachable signed in; without a profile there's no home spot to move.
  if (!isSignedIn(profile)) return { ok: true };
  const { accountEmail } = store.get();
  const saved = await rememberHome(profile.method === 'email' ? accountEmail : null, choice.district, choice.court);
  if (saved.ok) updateProfile({ district: choice.district, homeCourtId: choice.court.id });
  return saved;
}
