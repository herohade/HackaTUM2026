/**
 * What the map and its check-in button do about location. Pure.
 */
import type { CheckInDecision } from '@/features/community/check-in';
import type { LocationState } from '@/features/location/use-location';

/**
 * ready: we know where you are. off: denied or switched off, so "Location is
 * off" can help. pending: still asking or locating; a position may come (a
 * 'locating' that never resolves is treated as unknown, never as off).
 */
export type LocationGate = 'ready' | 'pending' | 'off';

export function locationGate(state: LocationState): LocationGate {
  if (state.status === 'located') return 'ready';
  if (state.status === 'denied' || state.status === 'off') return 'off';
  return 'pending';
}

/** What "Check in and find a buddy" does next. */
export type CheckInStep =
  | { kind: 'go' }
  | { kind: 'turn-on-location' }
  | { kind: 'locating' }
  | { kind: 'too-far'; distance: number };

export function checkInStep(gate: LocationGate, decision: CheckInDecision): CheckInStep {
  if (decision.kind === 'ok') return { kind: 'go' };
  if (decision.kind === 'too-far') return { kind: 'too-far', distance: decision.distance };
  return gate === 'off' ? { kind: 'turn-on-location' } : { kind: 'locating' };
}
