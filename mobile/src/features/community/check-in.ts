/**
 * Whether a check-in may count. Pure; screens decide what to show for each case.
 * Only verified check-ins (phone at the court) score, see features/points/rules.ts and features/coins/ledger.ts.
 */
import type { Court } from '@/features/courts/osm';
import { distanceMeters } from '@/features/courts/osm';
import { t } from '@/features/i18n';

/** You have to be this close to a court for a check-in to count. */
export const CHECK_IN_RADIUS_M = 150;

/** `label` is read when shown, so it follows the app language. */
export const CHECK_IN_DURATIONS = [
  {
    get label() {
      return t('checkIn.30min');
    },
    minutes: 30,
  },
  {
    get label() {
      return t('checkIn.1hour');
    },
    minutes: 60,
  },
  {
    get label() {
      return t('checkIn.2hours');
    },
    minutes: 120,
  },
] as const;

export const DEFAULT_CHECK_IN_MINUTES = 60;

export type CheckInDecision =
  | { kind: 'ok'; distance: number }
  | { kind: 'no-location' }
  | { kind: 'too-far'; distance: number };

export function checkInDecision(location: { lat: number; lon: number } | null, court: Court): CheckInDecision {
  if (!location) return { kind: 'no-location' };
  const distance = distanceMeters(location.lat, location.lon, court.lat, court.lon);
  return distance > CHECK_IN_RADIUS_M ? { kind: 'too-far', distance } : { kind: 'ok', distance };
}
