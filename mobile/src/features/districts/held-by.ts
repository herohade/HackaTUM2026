/**
 * "Held by": the district (team) that played at a court most this week. Pure.
 *
 * A visit is a day with a location-verified check-in, counted once per person
 * per day (same anti-farming rule as the court leaderboard). Players without a
 * district (browsing, not signed in) don't count for any team. A tie at the top
 * means nobody holds the court.
 */
import type { CheckIn } from '@/features/community/types';
import type { DistrictId } from '@/features/districts/districts';
import { dayKey, startOfWeek, WEEK } from '@/features/time/week';

export type Hold = { district: DistrictId; visits: number };

/** courtId → who holds it in the week containing `now`. Courts nobody holds are absent. */
export function holdersForWeek(checkIns: CheckIn[], now: number): Map<string, Hold> {
  const from = startOfWeek(now);
  return holdersBetween(checkIns, from, from + WEEK);
}

/** Same as `holdersForWeek`, for any window (e.g. last week, to spot a takeover). */
export function holdersBetween(checkIns: CheckIn[], from: number, to: number): Map<string, Hold> {
  // courtId → district → distinct "user@day" visits
  const visits = new Map<string, Map<DistrictId, Set<string>>>();
  for (const c of checkIns) {
    const district = c.user.district;
    if (!c.verified || district === undefined || c.createdAt < from || c.createdAt >= to) continue;
    let byDistrict = visits.get(c.courtId);
    if (!byDistrict) visits.set(c.courtId, (byDistrict = new Map()));
    let seen = byDistrict.get(district);
    if (!seen) byDistrict.set(district, (seen = new Set()));
    seen.add(`${c.user.id}@${dayKey(c.createdAt)}`);
  }

  const out = new Map<string, Hold>();
  for (const [courtId, byDistrict] of visits) {
    const leader = topDistrict(byDistrict);
    if (leader) out.set(courtId, leader);
  }
  return out;
}

function topDistrict(byDistrict: Map<DistrictId, Set<string>>): Hold | undefined {
  let best: Hold | undefined;
  let tied = false;
  for (const [district, seen] of byDistrict) {
    if (!best || seen.size > best.visits) {
      best = { district, visits: seen.size };
      tied = false;
    } else if (seen.size === best.visits) {
      tied = true;
    }
  }
  return tied ? undefined : best;
}
