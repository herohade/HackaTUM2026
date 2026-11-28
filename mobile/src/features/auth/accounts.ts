/**
 * Email accounts that live on this phone: demo mode only (no
 * EXPO_PUBLIC_API_URL). With the backend, accounts are on the server; screens
 * reach either through features/auth/session.ts.
 *
 * An account is a record in this phone's storage (SQLite-backed localStorage,
 * see lib/session-storage): the email, the name, a salted PBKDF2 hash of the
 * password (never the password itself), and the onboarding answers, so that
 * logging in again after a restart skips onboarding.
 *
 * TODO(auth): password reset needs the server to send email (a 30-minute link).
 */
import '@/lib/session-storage';
import type { AvatarColorId } from '@/features/profile/profile';

import { isDistrictId, type DistrictId } from '@/features/districts/districts';
import { equalBytes, fromHex, pbkdf2Sha256, toHex, utf8 } from '@/features/auth/pbkdf2';
import { normalizeEmail } from '@/features/auth/validation';

const STORAGE_KEY = 'munich-sports.local-accounts';
/**
 * Pure-JS PBKDF2 on Hermes is slow; 10,000 rounds keeps a log-in well under a
 * second while still making a stolen hash expensive to guess.
 */
const ITERATIONS = 10_000;
const SALT_BYTES = 16;
/** A phone is shared by a family at most; this bounds what we keep and scan. */
export const MAX_ACCOUNTS_PER_PHONE = 10;
/** After this many wrong passwords in a row, log-in waits. */
const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MS = 30_000;

export type AccountHome = { district: DistrictId; homeCourtId?: string };

/** What screens get: never the hash. */
export type LocalAccount = { email: string; name: string; home?: AccountHome; avatarColor?: AvatarColorId };

type StoredAccount = LocalAccount & { salt: string; hash: string; iterations: number; createdAt: number };

// ---------- storage ----------

let cache: StoredAccount[] | null = null;

function isStoredAccount(value: unknown): value is StoredAccount {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  const home = v.home as Record<string, unknown> | undefined;
  const homeOk =
    home === undefined ||
    (typeof home === 'object' &&
      home !== null &&
      typeof home.district === 'number' &&
      isDistrictId(home.district) &&
      (home.homeCourtId === undefined || typeof home.homeCourtId === 'string'));
  return (
    typeof v.email === 'string' &&
    typeof v.name === 'string' &&
    typeof v.salt === 'string' &&
    typeof v.hash === 'string' &&
    typeof v.iterations === 'number' &&
    typeof v.createdAt === 'number' &&
    homeOk
  );
}

function load(): StoredAccount[] {
  if (cache) return cache;
  try {
    const parsed: unknown = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) ?? '[]');
    cache = Array.isArray(parsed) ? parsed.filter(isStoredAccount).slice(0, MAX_ACCOUNTS_PER_PHONE) : [];
  } catch (e) {
    // Unreadable storage: start empty rather than block sign-in. Accounts then last until the app closes.
    console.warn('Local accounts unreadable, starting empty:', e);
    cache = [];
  }
  return cache;
}

function save(accounts: StoredAccount[]) {
  cache = accounts;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(accounts));
  } catch (e) {
    // No persistent storage (e.g. a private browser tab): the account works until the app closes.
    console.warn('Local accounts not saved:', e);
  }
}

function publicView({ email, name, home }: StoredAccount): LocalAccount {
  return home ? { email, name, home } : { email, name };
}

// ---------- hashing ----------

function randomSalt(): Uint8Array {
  const salt = new Uint8Array(SALT_BYTES);
  const webCrypto = (globalThis as { crypto?: { getRandomValues?: (array: Uint8Array) => Uint8Array } }).crypto;
  if (webCrypto?.getRandomValues) return webCrypto.getRandomValues(salt);
  // No Web Crypto on this runtime. A salt only has to be unique per account, not secret.
  for (let i = 0; i < salt.length; i++) salt[i] = Math.floor(Math.random() * 256);
  return salt;
}

/** Lets the pressed button render its busy state before the hashing blocks the JS thread. */
const nextFrame = () => new Promise<void>((resolve) => setTimeout(resolve, 16));

function hashPassword(password: string, salt: Uint8Array, iterations: number): Uint8Array {
  return pbkdf2Sha256(utf8(password), salt, iterations);
}

/** Same work for a missing account as for a wrong password, so timing doesn't say which. */
const DUMMY_SALT = new Uint8Array(SALT_BYTES);

// ---------- log-in throttle ----------

let failedLogins = 0;
let lockedUntil = 0;

/** Seconds left before another log-in try, or 0. Pure on its inputs. */
export function lockoutSecondsLeft(until: number, now: number): number {
  return until > now ? Math.ceil((until - now) / 1000) : 0;
}

function recordFailedLogin(now: number) {
  failedLogins += 1;
  if (failedLogins >= MAX_FAILED_LOGINS) {
    failedLogins = 0;
    lockedUntil = now + LOCKOUT_MS;
  }
}

// ---------- actions ----------

export type CreateAccountResult = { ok: true; account: LocalAccount } | { ok: false; reason: 'exists' | 'full' };

/** The caller validated name, email and password with `checkSignUp`. */
export async function createLocalAccount(input: { name: string; email: string; password: string }): Promise<CreateAccountResult> {
  const email = normalizeEmail(input.email);
  const accounts = load();
  if (accounts.some((a) => a.email === email)) return { ok: false, reason: 'exists' };
  if (accounts.length >= MAX_ACCOUNTS_PER_PHONE) return { ok: false, reason: 'full' };
  await nextFrame();
  const salt = randomSalt();
  const stored: StoredAccount = {
    email,
    name: input.name,
    salt: toHex(salt),
    hash: toHex(hashPassword(input.password, salt, ITERATIONS)),
    iterations: ITERATIONS,
    createdAt: Date.now(),
  };
  save([...load(), stored]);
  return { ok: true, account: publicView(stored) };
}

export type LogInResult =
  | { ok: true; account: LocalAccount }
  /** One answer for unknown email and wrong password, so the form doesn't reveal who has an account. */
  | { ok: false; reason: 'mismatch' }
  | { ok: false; reason: 'locked'; secondsLeft: number };

export async function logInLocal(rawEmail: string, password: string): Promise<LogInResult> {
  const locked = lockoutSecondsLeft(lockedUntil, Date.now());
  if (locked > 0) return { ok: false, reason: 'locked', secondsLeft: locked };
  const email = normalizeEmail(rawEmail);
  const account = load().find((a) => a.email === email);
  await nextFrame();
  const salt = account ? fromHex(account.salt) : DUMMY_SALT;
  const hash = hashPassword(password, salt, account?.iterations ?? ITERATIONS);
  if (account && equalBytes(hash, fromHex(account.hash))) {
    failedLogins = 0;
    return { ok: true, account: publicView(account) };
  }
  recordFailedLogin(Date.now());
  return { ok: false, reason: 'mismatch' };
}

/** Remembers the onboarding answers, so the next log-in on this phone goes straight home. */
export function saveAccountHome(rawEmail: string, home: AccountHome) {
  const email = normalizeEmail(rawEmail);
  const accounts = load();
  if (!accounts.some((a) => a.email === email)) return;
  save(accounts.map((a) => (a.email === email ? { ...a, home } : a)));
}
