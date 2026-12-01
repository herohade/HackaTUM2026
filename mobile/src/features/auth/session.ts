/**
 * Accounts: sign up, log in, log out and the saved session at app start. One
 * function each, so screens never ask which mode the app is in:
 * - **Backend** (EXPO_PUBLIC_API_URL set): real accounts on the server
 *   (features/community/backend.ts, "auth"). The session token stays on this
 *   phone, so a restart keeps you logged in; community data loads only while
 *   you are.
 * - **Demo** (no API URL): the local accounts in accounts.ts. Nothing leaves
 *   the phone, and a restart logs you out.
 *
 * Log out is the profile store's `signOut` (the profile screen calls it); it
 * ends the session through `endSession` below.
 */
import { createLocalAccount, logInLocal, type LocalAccount } from '@/features/auth/accounts';
import { accountEmail, clearOnboarding, signInWithAccount, startEmailOnboarding } from '@/features/auth/onboarding';
import { normalizeEmail } from '@/features/auth/validation';
import { forgetWardrobe } from '@/features/coins/wardrobe';
import * as backend from '@/features/community/backend';
import { startCommunity, stopCommunity } from '@/features/community/store';
import { isSignedIn } from '@/features/profile/profile';
import { getProfile, onSignOut, signOut, useProfile } from '@/features/profile/store';
import { createStore, useStore } from '@/features/store/create-store';
import { ApiError } from '@/lib/api';

/** An account as the screens see it, in both modes: never a password or a token. `home` once a home spot is picked. */
export type Account = LocalAccount;

type Unavailable = { ok: false; reason: 'rate-limited' | 'unavailable' };

export type SignUpResult =
  | { ok: true; account: Account }
  /** exists: the email has an account. full: demo only, the phone keeps MAX_ACCOUNTS_PER_PHONE. */
  | { ok: false; reason: 'exists' | 'full' }
  /** The server turned the input down; `message` is written for the user. */
  | { ok: false; reason: 'rejected'; message: string }
  | Unavailable;

export type LogInResult =
  | { ok: true; account: Account }
  /** One answer for unknown email and wrong password, so the form doesn't reveal who has an account. */
  | { ok: false; reason: 'mismatch' }
  /** Demo only: too many wrong passwords on this phone. */
  | { ok: false; reason: 'locked'; secondsLeft: number }
  | Unavailable;

// ---------- the saved session ----------

/** True while the app checks a saved session with the server; Home waits instead of sending you to Welcome. */
const restoring = createStore({ restoring: backend.backendEnabled && backend.hasSession() });
let restoreStarted = false;

export function useRestoringSession(): boolean {
  return useStore(restoring).restoring;
}

/**
 * Looking around without an account: the map only, no tab bar. Someone whose
 * saved session is still being checked isn't a guest yet, so a returning
 * player never sees the guest layout flash at start-up.
 */
export function useIsGuest(): boolean {
  const profile = useProfile();
  return !useRestoringSession() && !isSignedIn(profile);
}

/**
 * App start (root layout): logs back in with the saved session token. An
 * account without a home spot continues onboarding. Without a token, or when
 * the server no longer knows it, you stay a guest. Runs once.
 */
export function restoreSession() {
  if (restoreStarted) return;
  restoreStarted = true;
  if (!restoring.get().restoring) return;
  (async () => {
    try {
      const account = await backend.restoreAccount();
      if (account) enterAccount(account);
    } catch (e) {
      // Offline or the server is down: the token stays. A guest for now, and signed back in as soon as the server answers.
      console.warn('Could not restore the saved session yet; trying again:', e);
      restoreLater(0);
    } finally {
      restoring.set({ restoring: false });
    }
  })();
}

/**
 * Keeps trying to restore the saved session after a failed start (5 s, 10 s, 20 s, then every
 * minute), for as long as nobody signed in on this phone in the meantime.
 */
function restoreLater(attempt: number) {
  setTimeout(async () => {
    const stillGuest = () => backend.hasSession() && !isSignedIn(getProfile());
    if (!stillGuest()) return;
    try {
      const account = await backend.restoreAccount();
      if (account && stillGuest()) enterAccount(account);
    } catch {
      restoreLater(attempt + 1);
    }
  }, Math.min(60000, 5000 * 2 ** attempt));
}

/** Into the app with a saved session: home if the account has a home spot, else back into onboarding. */
function enterAccount(server: backend.ServerAccount) {
  startCommunity({ id: server.id, name: server.name });
  const account = accountOf(server);
  if (account.home) signInWithAccount({ ...account, home: account.home });
  else startEmailOnboarding(account);
}

function accountOf(server: backend.ServerAccount): Account {
  const base = { email: server.email, name: server.name, ...(server.avatarColor ? { avatarColor: server.avatarColor } : {}) };
  if (server.homeCourtId === null || server.district === null) return base;
  return { ...base, home: { district: server.district, homeCourtId: server.homeCourtId } };
}

// ---------- sign up, log in ----------

/** The caller validated the input with `checkSignUp` (validation.ts). With the backend, community data starts loading. */
export async function signUp(input: { name: string; email: string; password: string }): Promise<SignUpResult> {
  if (!backend.backendEnabled) return createLocalAccount(input);
  try {
    const server = await backend.signUp(input);
    startCommunity({ id: server.id, name: server.name });
    return { ok: true, account: accountOf(server) };
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) return { ok: false, reason: 'exists' };
    if (e instanceof ApiError && e.status === 400) return { ok: false, reason: 'rejected', message: e.message };
    return unavailable('Sign-up', e);
  }
}

/** The caller checked the email's format. With the backend, community data starts loading. */
export async function logIn(email: string, password: string): Promise<LogInResult> {
  if (!backend.backendEnabled) return logInLocal(email, password);
  try {
    const server = await backend.logIn(normalizeEmail(email), password);
    startCommunity({ id: server.id, name: server.name });
    return { ok: true, account: accountOf(server) };
  } catch (e) {
    // 400 is input the form already checks (an email's format): the same answer as a wrong password.
    if (e instanceof ApiError && (e.status === 401 || e.status === 400)) return { ok: false, reason: 'mismatch' };
    return unavailable('Log-in', e);
  }
}

/** Rate limited (429), or the server couldn't be reached or failed. Logged here, once. */
function unavailable(what: string, e: unknown): Unavailable {
  if (e instanceof ApiError && e.status === 429) return { ok: false, reason: 'rate-limited' };
  console.warn(`${what} failed:`, e);
  return { ok: false, reason: 'unavailable' };
}

// ---------- log out ----------

/**
 * Everything signing out ends besides the profile: the community data and its
 * live updates, a half-done onboarding, and the session on the server and on
 * this phone. The phone forgets the token even if the server can't be told.
 */
function endSession() {
  stopCommunity();
  clearOnboarding();
  if (!backend.backendEnabled) return;
  backend.logOut().catch((e: unknown) => console.warn('Logging out on the server failed; this phone forgot the session anyway:', e));
}

onSignOut(endSession);

// ---------- delete the account ----------

export type DeleteAccountResult = { ok: true } | { ok: false; reason: 'wrong-password' } | Unavailable;

/**
 * Deletes the signed-in account and all its data on the server, then signs out on this phone.
 * The caller moves to Welcome. Only with the backend: the demo has no account on a server.
 */
export async function deleteAccount(password: string): Promise<DeleteAccountResult> {
  if (!backend.backendEnabled) return { ok: false, reason: 'unavailable' };
  const email = accountEmail();
  try {
    await backend.deleteAccount(password);
  } catch (e) {
    if (e instanceof ApiError && e.status === 403) return { ok: false, reason: 'wrong-password' };
    return unavailable('Deleting the account', e);
  }
  if (email) forgetWardrobe(email);
  // The session is gone on the server and on this phone; this ends the rest (profile, community data).
  signOut();
  return { ok: true };
}
