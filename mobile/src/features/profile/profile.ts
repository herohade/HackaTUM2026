/**
 * The local profile. Pure types and decisions; state lives in profile/store.ts.
 *
 * TODO(auth): sign-in is a local mock. "Continue with Google" and "Continue
 * with email" both lead to a small local setup (name, home district); nothing
 * leaves the phone. Swap `signIn` in the store for real auth later.
 */
import type { CheckIn, Membership } from '@/features/community/types';
import type { DistrictId } from '@/features/districts/districts';

export type SignInMethod = 'google' | 'email';

export type Profile =
  /** First run: hasn't picked "sign in" or "just look" yet. */
  | { status: 'new' }
  /** "Just look at the map first": can browse, can't check in or play. */
  | { status: 'browsing' }
  | {
      status: 'signed-in';
      method: SignInMethod;
      name: string;
      district: DistrictId;
      /** Chosen on the profile screen; otherwise derived, see `homeSpotId`. */
      homeCourtId?: string;
      /** Picked on Change my info; lilac ("violet") until then. Only this phone shows it. */
      avatarColor?: AvatarColorId;
    };

/** Your avatar's colour choices (Change my info). The colours themselves are in components/avatar.tsx. */
export const AVATAR_COLOR_IDS = ['violet', 'teal', 'orange', 'pink', 'blue'] as const;
export type AvatarColorId = (typeof AVATAR_COLOR_IDS)[number];

export type SignedInProfile = Extract<Profile, { status: 'signed-in' }>;

export type Settings = {
  /** "Match requests": tell me when someone wants a game. */
  requests: boolean;
  /** "Open hour reminders": 30 minutes before your home spot's open hour. */
  reminders: boolean;
  /** "Show me at a spot": only while checked in. */
  visible: boolean;
  /** "Friendly games only": no ranked results for me. */
  friendlyOnly: boolean;
};

export const DEFAULT_SETTINGS: Settings = { requests: true, reminders: true, visible: true, friendlyOnly: false };

export function isSignedIn(profile: Profile): profile is SignedInProfile {
  return profile.status === 'signed-in';
}

export const MAX_NAME_LENGTH = 24;

export type NameCheck = { ok: true; name: string } | { ok: false; reason: 'empty' | 'too-long' };

export function checkName(raw: string): NameCheck {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length === 0) return { ok: false, reason: 'empty' };
  if (name.length > MAX_NAME_LENGTH) return { ok: false, reason: 'too-long' };
  return { ok: true, name };
}

/** First letter for avatars; "?" for an empty name. */
export function initialOf(name: string): string {
  const first = Array.from(name.trim())[0];
  return first ? first.toLocaleUpperCase('de-DE') : '?';
}

/**
 * Your home spot: the one you picked, else the court of your first verified
 * check-in ("your first check-in at a spot makes you a regular there"), else
 * the first community you joined.
 */
export function homeSpotId(
  profile: Profile,
  myCheckIns: CheckIn[],
  myMemberships: Membership[],
): string | undefined {
  if (isSignedIn(profile) && profile.homeCourtId) return profile.homeCourtId;
  let first: CheckIn | undefined;
  for (const c of myCheckIns) if (c.verified && (!first || c.createdAt < first.createdAt)) first = c;
  if (first) return first.courtId;
  let joined: Membership | undefined;
  for (const m of myMemberships) if (!joined || m.joinedAt < joined.joinedAt) joined = m;
  return joined?.courtId;
}
