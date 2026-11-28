/**
 * Email accounts: input rules and password hashing.
 *
 * Passwords are hashed with scrypt (node:crypto, no extra dependency) and a
 * random salt per user; the stored string carries its own parameters so they
 * can be raised later without breaking old hashes. The rules match the app's
 * sign-up screen (mobile/src/features/auth/validation.ts).
 */
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const KEY_LENGTH = 32;
const COST = { N: 16384, r: 8, p: 1 };
const MAX_PASSWORD = 200;

function derive(password: string, salt: Buffer, cost: { N: number; r: number; p: number }): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, KEY_LENGTH, { ...cost, maxmem: 64 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, COST);
  return `scrypt$${COST.N}$${COST.r}$${COST.p}$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, n, r, p, salt, key] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !key) return false;
  const expected = Buffer.from(key, 'base64');
  const actual = await derive(password, Buffer.from(salt, 'base64'), { N: Number(n), r: Number(r), p: Number(p) });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Hash of a password nobody has, so an unknown email costs as much time as a wrong password. */
export const DUMMY_HASH = await hashPassword(randomBytes(16).toString('hex'));

/** Lower-cased, trimmed email, or null when it isn't one. */
export function normaliseEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

/** What's wrong with a new password (user-facing), or null when it's fine. */
export function passwordProblem(value: unknown): string | null {
  if (typeof value !== 'string' || value.length < 8) return 'Use at least 8 characters';
  if (value.length > MAX_PASSWORD) return `Use at most ${MAX_PASSWORD} characters`;
  if (!/\d/.test(value)) return 'Add a number';
  if (!/[a-z]/.test(value) || !/[A-Z]/.test(value)) return 'Use upper and lower case letters';
  return null;
}
