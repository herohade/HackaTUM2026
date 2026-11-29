/**
 * Error texts the server sends (server/src) stay English there. Where the app
 * shows one directly, the known ones are translated here; anything else is
 * shown as the server wrote it.
 */
import { t, type Key } from '@/features/i18n';

const KNOWN: Record<string, Key> = {
  'Enter a valid email address': 'serverError.email',
  'Use at least 8 characters': 'serverError.passwordShort',
  'Add a number': 'serverError.passwordNumber',
  'Use upper and lower case letters': 'serverError.passwordCase',
  'An account with this email already exists': 'serverError.exists',
  'Email or password is wrong': 'serverError.wrongLogin',
  'Too many requests, try again later': 'serverError.tooMany',
  'Photo too large (max 2 MB)': 'serverError.photoTooLarge',
  'Join this court to add photos': 'serverError.joinForPhotos',
  'Match is full': 'serverError.matchFull',
  'Invalid data': 'serverError.invalid',
  'Server error': 'serverError.server',
};

/** The server's message in the app's language when we know it, else as sent. */
export function serverMessage(raw: string): string {
  const key = KNOWN[raw.trim()];
  if (key) return t(key);
  const atMost = /^Use at most (\d+) characters$/.exec(raw);
  if (atMost) return t('serverError.passwordLong', { count: Number(atMost[1]) });
  const field = /^name must be (\d+)–(\d+) characters$/.exec(raw);
  if (field) return t('serverError.nameLength', { min: Number(field[1]), max: Number(field[2]) });
  return raw;
}
