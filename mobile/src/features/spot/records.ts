/**
 * Every scored game's community points, for the spot goal and the weekly recap.
 *
 * TODO(points): features/points/store.ts keeps these records but doesn't
 * export them. Until it offers a `usePointsRecords()` hook (asked for in the
 * group D PR), this rebuilds them from the same pure rules, the same way that
 * store does: in demo mode the demo regulars' games (features/points/demo.ts)
 * first, then your confirmed games. Swap the body for that hook when it lands.
 */
import { useMemo } from 'react';

import { seasonAt } from '@/features/coins/season';
import { isDemo, useCommunity, useNow } from '@/features/community/store';
import { getGames } from '@/features/games/store';
import { demoGames } from '@/features/points/demo';
import { scoreGames, type GamePoints, type PointsCheckIn, type PointsGame } from '@/features/points/rules';
import { toPointsGame } from '@/features/points/store';

function seasonWindow(at: number) {
  const season = seasonAt(at);
  return { from: season.startsAt, to: season.endsAt };
}

export function usePointsRecords(): GamePoints[] {
  const { checkIns } = useCommunity();
  // Games aren't observable from here; a minute's tick picks up newly confirmed ones.
  const now = useNow(60000);
  return useMemo(() => {
    const presence: PointsCheckIn[] = checkIns.map((c) => ({
      userId: c.user.id,
      courtId: c.courtId,
      from: c.createdAt,
      until: c.until,
      verified: c.verified,
    }));
    const demo = isDemo() ? demoGames(presence, now) : { games: [], presence: [] };
    const mine = getGames()
      .map(toPointsGame)
      .filter((g): g is PointsGame => g?.confirmed === true);
    return scoreGames([...demo.games, ...mine], [...presence, ...demo.presence], seasonWindow);
  }, [checkIns, now]);
}
