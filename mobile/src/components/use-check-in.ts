/**
 * The screens' side of features/games/check-in-flow.ts: runs a check-in and
 * opens what comes next (the buddy's request, "Nobody here yet", or "Log in
 * to play" for a guest). Refusals come back to the caller, which
 * shows them its own way (a toast on Home, a banner in the sheets).
 */
import { router } from 'expo-router';

import { promptForAccount } from '@/components/auth/require-account';
import { useMyCheckIn } from '@/features/community/store';
import type { Court } from '@/features/courts/osm';
import {
  checkInAndFindBuddy,
  checkInForTesting,
  type CheckInOutcome,
  type CheckInRefusal,
} from '@/features/games/check-in-flow';
import { refreshLocation, useLocation } from '@/features/location/use-location';
import { useProfile } from '@/features/profile/store';

/**
 * push: from a full screen (Home, the map, the court page). replace: from a
 * sheet that should make way for the next screen (no caller since the court
 * page stopped being a form sheet).
 */
type Navigate = 'push' | 'replace';

export function useCheckIn({ navigate }: { navigate: Navigate }) {
  const profile = useProfile();
  const location = useLocation();
  const myCheckIn = useMyCheckIn();
  const alreadyHere = (court: Court) => myCheckIn?.courtId === court.id;

  /** Returns the refusal when nothing was recorded, else null (and the next screen is open). */
  const checkIn = (court: Court, minutes?: number): CheckInRefusal | null =>
    follow(court, checkInAndFindBuddy({ court, profile, location, alreadyHere: alreadyHere(court), minutes }), navigate);

  /** Testing only (__DEV__ builds): skips the location rule. */
  const checkInAnyway = (court: Court, minutes?: number): CheckInRefusal | null =>
    follow(court, checkInForTesting({ court, profile, alreadyHere: alreadyHere(court), minutes }), navigate);

  return { checkIn, checkInAnyway };
}

function follow(court: Court, outcome: CheckInOutcome, navigate: Navigate): CheckInRefusal | null {
  const go = navigate === 'replace' ? router.replace : router.push;
  switch (outcome.kind) {
    case 'too-far':
    case 'locating':
      // The position may be old or a fix may have failed: the next try uses a fresh one.
      refreshLocation();
      return outcome;
    case 'needs-profile':
      promptForAccount();
      return null;
    case 'request':
      go({ pathname: '/request/[id]', params: { id: outcome.requestId } });
      return null;
    case 'alone':
      go({ pathname: '/nobody-here/[id]', params: { id: court.id } });
      return null;
    default:
      return outcome;
  }
}
