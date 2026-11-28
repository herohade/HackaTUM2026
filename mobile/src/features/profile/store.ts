/**
 * Local profile and settings, in memory. TODO(auth): real accounts; TODO(backend):
 * persist. Until then the welcome screen shows again after every app restart.
 */
import { useMemo } from 'react';

import type { User } from '@/features/community/types';
import type { DistrictId } from '@/features/districts/districts';
import {
  DEFAULT_SETTINGS,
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

export function updateProfile(patch: { name?: string; district?: DistrictId; homeCourtId?: string }) {
  const { profile } = store.get();
  if (!isSignedIn(profile)) return;
  store.set({ profile: { ...profile, ...patch } });
}

/** Back to browsing. Activity stays on this phone (TODO(backend): tied to the account). */
export function signOut() {
  store.set({ profile: { status: 'browsing' } });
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
  return isSignedIn(profile) ? { id: ME_ID, name: profile.name, district: profile.district } : { id: ME_ID, name: 'You' };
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
