/**
 * Decisions for "12 Buddy found" (the match-request screen). Pure; state in
 * games/store.ts, request rules in games/requests.ts.
 */
import type { Membership } from '@/features/community/types';
import { REQUEST_HURRY_SECONDS, type RequestStatus } from '@/features/games/requests';
import { t } from '@/features/i18n';

/** What the bottom of the screen shows: the countdown, "You're on!", or "No worries". */
export type RequestPhase = 'waiting' | 'accepted' | 'over';

export function requestPhase(status: RequestStatus): RequestPhase {
  if (status === 'pending') return 'waiting';
  if (status === 'accepted') return 'accepted';
  return 'over';
}

/** "0:07". Whole seconds, rounded up, so the number reaches 0 when the bar is empty. */
export function countdownLabel(secondsLeft: number): string {
  const whole = Math.max(0, Math.ceil(secondsLeft));
  const minutes = Math.floor(whole / 60);
  return `${minutes}:${String(whole % 60).padStart(2, '0')}`;
}

/** The last few seconds turn orange. */
export function isHurry(secondsLeft: number): boolean {
  return secondsLeft <= REQUEST_HURRY_SECONDS;
}

/**
 * The "You're on!" line. Names the court when this phone knows it; a sport
 * label in its place would read "Go to Table tennis.", so then it names the buddy.
 */
export function acceptedLine(buddyName: string, spotName?: string): string {
  if (spotName) return t('request.onGoTo', { spot: spotName });
  return t('request.onGoMeet', { name: buddyName });
}

/** A member of the court's community: "Regular here" under their avatar. */
export function isRegularAt(userId: string, courtId: string, members: Membership[]): boolean {
  return members.some((m) => m.courtId === courtId && m.userId === userId);
}

/**
 * The line under the buddy's name on "Buddy found": the sport, then why you
 * might know them ("Regular here"), else their district. No table numbers:
 * the data has none.
 */
export function buddySubline(sportLabel: string, isRegular: boolean, districtShort?: string): string {
  if (isRegular) return `${sportLabel} · ${t('request.regularHere')}`;
  if (districtShort) return `${sportLabel} · ${districtShort}`;
  return sportLabel;
}
