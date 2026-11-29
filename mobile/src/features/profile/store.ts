/**
 * Your profile and settings on this phone, in memory. Accounts live in
 * features/auth/session.ts: with the backend a restart restores the profile
 * from the saved session; in demo mode the welcome screen shows again.
 */
import { useMemo } from 'react';

import type { User } from '@/features/community/types';
import type { DistrictId } from '@/features/districts/districts';
import { t } from '@/features/i18n';
import {
  DEFAULT_SETTINGS,
  type AvatarColorId,
  isSignedIn,
  type Profile,
  type Settings,
  type SignInMethod,
} from '@/features/profile/profile';
import { createStore, useStore } from '@/features/store/create-store';

/** Your id everywhere in the app. TODO(auth): the signed-in account's id. */
export const ME_ID = 'me';

const store = createStore<{ profile: Profile; settings: Settings }>({
  profile: { status: 'new' },
  settings: DEFAULT_SETTINGS,
});

// ---------- actions ----------

/** "Just look at the map first". */
export function startBrowsing() {
  if (store.get().profile.status === 'new') store.set({ profile: { status: 'browsing' } });
}

/** Finishes the local setup. The caller validated the name with `checkName`. */
export function signIn(input: { method: SignInMethod; name: string; district: DistrictId }) {
  store.set({ profile: { status: 'signed-in', ...input } });
}

export function updateProfile(patch: { name?: string; district?: DistrictId; homeCourtId?: string; avatarColor?: AvatarColorId }) {
  const { profile } = store.get();
  if (!isSignedIn(profile)) return;
  store.set({ profile: { ...profile, ...patch } });
}

/**
 * The rest of signing out: the server session, the token on this phone, the
 * community data and any half-done onboarding. features/auth/session.ts
 * registers it. It isn't imported here because auth and community both import
 * this store; the cycle would load community/store before ME_ID exists.
 */
let endSession: () => void = () => {
  if (__DEV__) console.error('signOut: features/auth/session.ts never registered its session end, so the session stays open.');
};

export function onSignOut(handler: () => void) {
  endSession = handler;
}

/**
 * Log out: back to a guest, and the session ends (see onSignOut). The caller
 * moves to Welcome. The demo's local activity (coins, games) stays on this phone.
 */
export function signOut() {
  store.set({ profile: { status: 'browsing' } });
  endSession();
}

export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  store.set({ settings: { ...store.get().settings, [key]: value } });
}

// ---------- reads ----------

export function getProfile(): Profile {
  return store.get().profile;
}

export function getSettings(): Settings {
  return store.get().settings;
}

/** You, as other people see you: your name and your team. */
export function currentUser(): User {
  return userOf(store.get().profile);
}

function userOf(profile: Profile): User {
  return isSignedIn(profile) ? { id: ME_ID, name: profile.name, district: profile.district } : { id: ME_ID, name: t('common.you') };
}

// ---------- hooks ----------

export function useProfile(): Profile {
  return useStore(store).profile;
}

export function useSettings(): Settings {
  return useStore(store).settings;
}

export function useMe(): User {
  const { profile } = useStore(store);
  return useMemo(() => userOf(profile), [profile]);
}
