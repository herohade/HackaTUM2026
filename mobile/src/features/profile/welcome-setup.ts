/**
 * The local profile setup after "Continue with Google / email". Pure.
 * TODO(auth): no real sign-in happens; the profile stays on this phone.
 */
import type { DistrictId } from '@/features/districts/districts';
import { checkName, type SignInMethod } from '@/features/profile/profile';

/** The `method` route param, or undefined when it's missing or unknown. */
export function parseSignInMethod(raw: string | string[] | undefined): SignInMethod | undefined {
  if (raw === 'google' || raw === 'email') return raw;
  return undefined;
}

export type SetupProblems = { name?: 'empty' | 'too-long'; district?: 'missing' };

export type SetupCheck = { ok: true; name: string; district: DistrictId } | { ok: false; problems: SetupProblems };

/** Both a usable name and a home district are needed. */
export function checkSetup(input: { name: string; district: DistrictId | undefined }): SetupCheck {
  const name = checkName(input.name);
  if (name.ok && input.district !== undefined) return { ok: true, name: name.name, district: input.district };
  return {
    ok: false,
    problems: {
      name: name.ok ? undefined : name.reason,
      district: input.district === undefined ? 'missing' : undefined,
    },
  };
}
