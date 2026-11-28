/**
 * "Check in" anywhere (Home's home spot card, the map's spot sheet, a spot's
 * page): who may check in, the location rule, the check-in, then a buddy
 * (design flow: check in → match request, or "Nobody here yet"). No React and
 * no navigation; components/use-check-in.ts turns the outcome into screens.
 */
import { checkInDecision, DEFAULT_CHECK_IN_MINUTES } from '@/features/community/check-in';
import { checkIn } from '@/features/community/store';
import { formatDistance } from '@/features/courts/format';
import type { Court } from '@/features/courts/osm';
import { findBuddy, type FindBuddyResult } from '@/features/games/store';
import { checkInStep, locationGate, type CheckInStep } from '@/features/location/map-gate';
import type { LocationState } from '@/features/location/use-location';
import { isSignedIn, type Profile } from '@/features/profile/profile';

/** Why nothing was recorded: too far, location off, or still locating. */
export type CheckInRefusal = Exclude<CheckInStep, { kind: 'go' }>;

export type CheckInOutcome =
  /** Browsing without a profile: you can look but not check in (profile.ts). */
  | { kind: 'needs-profile' }
  | CheckInRefusal
  /** Checked in: a buddy's request, or nobody else is there yet. */
  | FindBuddyResult;

type Input = {
  court: Court;
  profile: Profile;
  location: LocationState;
  /** Already checked in at this spot: skip straight to finding a buddy. */
  alreadyHere: boolean;
  minutes?: number;
};

export function checkInAndFindBuddy({ court, profile, location, alreadyHere, minutes = DEFAULT_CHECK_IN_MINUTES }: Input): CheckInOutcome {
  if (!isSignedIn(profile)) return { kind: 'needs-profile' };
  if (!alreadyHere) {
    const position = location.status === 'located' ? location.position : null;
    const step = checkInStep(locationGate(location), checkInDecision(position, court));
    if (step.kind !== 'go') return step;
    checkIn(court.id, minutes, true, position);
  }
  return findBuddy(court.id, court.sport);
}

/**
 * Testing only (__DEV__ builds): demos rarely happen at a spot, so this skips
 * the location rule. It still needs a profile.
 */
export function checkInForTesting({ court, profile, alreadyHere, minutes = DEFAULT_CHECK_IN_MINUTES }: Omit<Input, 'location'>): CheckInOutcome {
  if (!isSignedIn(profile)) return { kind: 'needs-profile' };
  // Pretend to stand at the spot, so the server verifies it too.
  if (!alreadyHere) checkIn(court.id, minutes, true, { lat: court.lat, lon: court.lon });
  return findBuddy(court.id, court.sport);
}

/** The same words wherever a check-in is refused. */
export function checkInRefusalText(refusal: CheckInRefusal): string {
  switch (refusal.kind) {
    case 'too-far':
      return `You're ${formatDistance(refusal.distance)}. Check in when you're at the spot.`;
    case 'turn-on-location':
      return "Turn on location so we can see you're at the spot.";
    case 'locating':
      return 'Still finding where you are. Try again in a moment.';
  }
}
