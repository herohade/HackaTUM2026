/**
 * Guests (not logged in) can look at the map and the courts; everything that
 * needs an account asks them to log in first, in one place.
 *
 *   if (!requireAccount()) return;
 *
 * at the start of every such action: check in, find a buddy, join or leave a
 * community, create or join a match, vote, add a photo, buy in the shop.
 */
import { router } from 'expo-router';

import { isSignedIn } from '@/features/profile/profile';
import { getProfile } from '@/features/profile/store';

/** Opens "Log in to play" (app/account-needed.tsx) over the current screen. */
export function promptForAccount() {
  router.push('/account-needed');
}

/** True when you're logged in. Otherwise opens "Log in to play" and returns false: the caller stops there. */
export function requireAccount(): boolean {
  if (isSignedIn(getProfile())) return true;
  promptForAccount();
  return false;
}
