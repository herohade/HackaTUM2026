/**
 * Per-court leaderboard: "Regulars this month".
 *
 * Showing up is what scores, not winning (see the project brief):
 * - a visit is a day with a location-verified check-in at this court; several
 *   check-ins on one day still count once, so nobody can farm points
 * - playing in a match here adds a little on top
 */
import type { CheckIn, Match, User } from '@/features/community/types';

export const WINDOW_DAYS = 30;
export const POINTS_PER_VISIT = 10;
export const POINTS_PER_MATCH = 5;

export type Standing = { user: User; visits: number; matches: number; points: number; rank: number };

const dayKey = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

export function leaderboard(courtId: string, checkIns: CheckIn[], matches: Match[], now: number): Standing[] {
  const since = now - WINDOW_DAYS * 86400000;
  const rows = new Map<string, { user: User; days: Set<string>; matches: number }>();
  const row = (u: User) => {
    let r = rows.get(u.id);
    if (!r) rows.set(u.id, (r = { user: u, days: new Set(), matches: 0 }));
    return r;
  };

  for (const c of checkIns) {
    if (c.courtId === courtId && c.verified && c.createdAt >= since) row(c.user).days.add(dayKey(c.createdAt));
  }
  for (const m of matches) {
    // Only matches that have started count as played.
    if (m.courtId === courtId && m.startsAt >= since && m.startsAt <= now) for (const p of m.players) row(p).matches++;
  }

  const sorted = [...rows.values()]
    .map((r) => ({
      user: r.user,
      visits: r.days.size,
      matches: r.matches,
      points: r.days.size * POINTS_PER_VISIT + r.matches * POINTS_PER_MATCH,
    }))
    .filter((r) => r.points > 0)
    .sort((a, b) => b.points - a.points || b.visits - a.visits || a.user.name.localeCompare(b.user.name));

  // Equal points share a rank (1, 2, 2, 4).
  const out: Standing[] = [];
  sorted.forEach((r, i) => {
    const prev = out[i - 1];
    out.push({ ...r, rank: prev && prev.points === r.points ? prev.rank : i + 1 });
  });
  return out;
}
