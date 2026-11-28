/**
 * "Check in" on the home spot card: the check-in rule, then the check-in,
 * then a buddy (the design's flow Home → Match request). The caller turns the
 * outcome into navigation; nothing here knows about screens.
 *
 * The map's "Check in and find a buddy" does the same; this can move to
 * features/games once the map uses it too.
 */
import { checkInDecision, DEFAULT_CHECK_IN_MINUTES } from '@/features/community/check-in';
import { checkIn } from '@/features/community/store';
import type { Court } from '@/features/courts/osm';
import { findBuddy } from '@/features/games/store';
import type { LatLon } from '@/features/location/use-location';

export type CheckInOutcome =
  /** Location unknown: ask for it ("Location is off"). */
  | { kind: 'no-location' }
  /** Further than CHECK_IN_RADIUS_M from the court: nothing was recorded. */
  | { kind: 'too-far'; distance: number }
  /** Checked in; someone at the court got a request ready for you. */
  | { kind: 'request'; requestId: string }
  /** Checked in; nobody else is there yet ("Nobody here yet"). */
  | { kind: 'alone' };

export function checkInAndFindBuddy(court: Court, location: LatLon | null): CheckInOutcome {
  const decision = checkInDecision(location, court);
  if (decision.kind !== 'ok') return decision;
  checkIn(court.id, DEFAULT_CHECK_IN_MINUTES, true, location);
  return findBuddy(court.id, court.sport);
}
