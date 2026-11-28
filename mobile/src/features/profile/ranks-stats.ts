/**
 * Numbers and choices for the profile screen. Pure; the screen reads the
 * community and games stores and passes them in.
 */
import type { CheckIn, Membership } from '@/features/community/types';
import { pastOpponents, playedAt, type Game } from '@/features/games/results';

/** The three tiles on the profile card. */
export type ProfileStats = {
  /** Games that count as played: friendly, confirmed, disputed or unanswered (same rule as the coins). */
  games: number;
  /** Courts with at least one location-verified check-in. */
  spots: number;
  /** Different people you've played. */
  buddies: number;
};

export function profileStats(userId: string, checkIns: readonly CheckIn[], games: Game[]): ProfileStats {
  const spots = new Set<string>();
  for (const c of checkIns) if (c.user.id === userId && c.verified) spots.add(c.courtId);
  const mine = games.filter((g) => g.players.some((p) => p.id === userId));
  return {
    games: mine.filter((g) => playedAt(g) !== undefined).length,
    spots: spots.size,
    buddies: pastOpponents(mine, userId).size,
  };
}

/** Courts you can pick as home spot: the ones you joined or checked in at, most recent first. */
export function homeSpotChoices(userId: string, checkIns: readonly CheckIn[], members: readonly Membership[]): string[] {
  const lastSeen = new Map<string, number>();
  const seen = (courtId: string, at: number) => {
    if ((lastSeen.get(courtId) ?? -Infinity) < at) lastSeen.set(courtId, at);
  };
  for (const c of checkIns) if (c.user.id === userId) seen(c.courtId, c.createdAt);
  for (const m of members) if (m.userId === userId) seen(m.courtId, m.joinedAt);
  return [...lastSeen.entries()].sort((a, b) => b[1] - a[1]).map(([courtId]) => courtId);
}
