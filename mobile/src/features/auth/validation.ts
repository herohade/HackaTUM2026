/**
 * Sign-up, log-in and reset form rules. Pure.
 * The password rules are the ones Sign up shows (design: SignUp.dc.html).
 */
import { t } from '@/features/i18n';
import { checkName, type NameCheck } from '@/features/profile/profile';

/** RFC 5321 caps an address at 254 characters. */
export const MAX_EMAIL_LENGTH = 254;
export const MIN_PASSWORD_LENGTH = 8;
/** Generous, but bounded: every character is hashed thousands of times. */
export const MAX_PASSWORD_LENGTH = 128;

/** Lower case, trimmed: the same address always finds the same account. */
export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

/**
 * A practical format check, not RFC 5322: one @, something before it, a dot in
 * the domain, no spaces. Whether the address exists only a sent email can tell.
 */
const EMAIL_FORMAT = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

export type EmailCheck = { ok: true; email: string } | { ok: false; reason: 'empty' | 'format' | 'too-long' };

export function checkEmail(raw: string): EmailCheck {
  const email = normalizeEmail(raw);
  if (email.length === 0) return { ok: false, reason: 'empty' };
  if (email.length > MAX_EMAIL_LENGTH) return { ok: false, reason: 'too-long' };
  if (!EMAIL_FORMAT.test(email)) return { ok: false, reason: 'format' };
  return { ok: true, email };
}

export type PasswordRule = 'length' | 'number' | 'mixedCase';

export const PASSWORD_RULES: readonly { rule: PasswordRule; label: string }[] = [
  {
    rule: 'length',
    get label() {
      return t('password.length', { count: MIN_PASSWORD_LENGTH });
    },
  },
  {
    rule: 'number',
    get label() {
      return t('password.number');
    },
  },
  {
    rule: 'mixedCase',
    get label() {
      return t('password.mixedCase');
    },
  },
];

/**
 * Which of the shown rules the password meets. Case is judged by case mapping,
 * not [A-Z], so "Ä" and "ß" count; it also avoids Unicode regex classes, which
 * older Hermes builds lack.
 */
export function passwordRulesMet(password: string): Record<PasswordRule, boolean> {
  const hasUpper = password !== password.toLowerCase();
  const hasLower = password !== password.toUpperCase();
  return {
    length: Array.from(password).length >= MIN_PASSWORD_LENGTH,
    number: /[0-9]/.test(password),
    mixedCase: hasUpper && hasLower,
  };
}

/** 0 to 3: how many rules are met; the strength bar fills this many segments. */
export function passwordScore(password: string): number {
  return Object.values(passwordRulesMet(password)).filter(Boolean).length;
}

export type PasswordCheck = { ok: true } | { ok: false; reason: 'weak' | 'too-long' };

export function checkNewPassword(password: string): PasswordCheck {
  if (password.length > MAX_PASSWORD_LENGTH) return { ok: false, reason: 'too-long' };
  if (passwordScore(password) < PASSWORD_RULES.length) return { ok: false, reason: 'weak' };
  return { ok: true };
}

export type SignUpInput = { name: string; email: string; password: string; consent: boolean };

export type SignUpProblems = {
  name?: Extract<NameCheck, { ok: false }>['reason'];
  email?: Extract<EmailCheck, { ok: false }>['reason'];
  password?: Extract<PasswordCheck, { ok: false }>['reason'];
  consent?: 'missing';
};

export type SignUpCheck =
  | { ok: true; name: string; email: string; password: string }
  | { ok: false; problems: SignUpProblems };

/** Everything Sign up needs before an account is made. */
export function checkSignUp(input: SignUpInput): SignUpCheck {
  const name = checkName(input.name);
  const email = checkEmail(input.email);
  const password = checkNewPassword(input.password);
  if (name.ok && email.ok && password.ok && input.consent) {
    return { ok: true, name: name.name, email: email.email, password: input.password };
  }
  return {
    ok: false,
    problems: {
      name: name.ok ? undefined : name.reason,
      email: email.ok ? undefined : email.reason,
      password: password.ok ? undefined : password.reason,
      consent: input.consent ? undefined : 'missing',
    },
  };
}
