/**
 * Buddy requests: "Lena is here and wants a game". Pure; state in games/store.ts.
 *
 * A request is answered within REQUEST_SECONDS or it expires. Its status is
 * derived from the stored answer and the clock, never stored, so an expiry
 * that passes while the screen is open needs no extra bookkeeping.
 */
import type { User } from '@/features/community/types';
import type { Sport } from '@/features/courts/osm';
import { MINUTE } from '@/features/time/week';

export const REQUEST_SECONDS = 20;
/** Below this many seconds the countdown turns orange in the design. */
export const REQUEST_HURRY_SECONDS = 5;
/** Games started from a buddy request are best of three ("Best of 3" on the request screen). */
export const REQUEST_BEST_OF = 3;
/**
 * After someone's request to you was declined or ran out, they aren't paired
 * with you again for this long: "Find another buddy" means someone else.
 */
export const MISSED_COOLDOWN_MS = 10 * MINUTE;

export type RequestAnswer = { kind: 'accepted'; at: number; gameId: string } | { kind: 'declined'; at: number };

/**
 * found: made when you looked for a buddy, and the screen that looked opens it.
 * arrived: came in later, on its own (a regular turned up), so the app opens it
 * wherever you are. TODO(backend): every request arrives as a push.
 */
export type RequestOrigin = 'found' | 'arrived';

export type BuddyRequest = {
  id: string;
  courtId: string;
  sport: Sport;
  from: User;
  to: User;
  origin: RequestOrigin;
  createdAt: number;
  expiresAt: number;
  answer?: RequestAnswer;
};

export type RequestStatus = 'pending' | 'accepted' | 'declined' | 'expired';

export function requestStatus(request: BuddyRequest, now: number): RequestStatus {
  if (request.answer) return request.answer.kind;
  return now >= request.expiresAt ? 'expired' : 'pending';
}

/** Seconds left to answer, as a fraction for progress bars too. */
export function timeLeft(request: BuddyRequest, now: number): { seconds: number; fraction: number } {
  const ms = Math.max(0, request.expiresAt - now);
  const total = request.expiresAt - request.createdAt;
  return { seconds: ms / 1000, fraction: total > 0 ? ms / total : 0 };
}

/**
 * Who to pair you with: someone at the court you haven't played yet (new
 * buddies score), else whoever is there. Undefined when you're alone.
 */
export function pickBuddy(candidates: User[], pastOpponentIds: Set<string>): User | undefined {
  return candidates.find((u) => !pastOpponentIds.has(u.id)) ?? candidates[0];
}

/** People whose request to `toId` was declined or ran out within MISSED_COOLDOWN_MS. */
export function recentlyMissed(requests: readonly BuddyRequest[], toId: string, now: number): Set<string> {
  const ids = new Set<string>();
  for (const r of requests) {
    if (r.to.id !== toId) continue;
    const endedAt = endedWithoutGameAt(r, now);
    if (endedAt !== undefined && now - endedAt < MISSED_COOLDOWN_MS) ids.add(r.from.id);
  }
  return ids;
}

function endedWithoutGameAt(request: BuddyRequest, now: number): number | undefined {
  if (request.answer?.kind === 'declined') return request.answer.at;
  if (requestStatus(request, now) === 'expired') return request.expiresAt;
  return undefined;
}
