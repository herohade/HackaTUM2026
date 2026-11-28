/**
 * Every scored game's community points, for the spot goal and the weekly recap.
 *
 * TODO(points): features/points/store.ts keeps these records but doesn't
 * export them. Until it offers a `usePointsRecords()` hook (asked for in the
 * group D PR), this rebuilds them from the same pure rules, the same way that
 * store does: in demo mode the demo regulars' games (features/points/demo.ts),
 * paired once, then your confirmed games. Swap the body for that hook when it lands.
 */
import { useMemo } from 'react';

import { seasonAt } from '@/features/coins/season';
import { isDemo, useCommunity } from '@/features/community/store';
import type { CheckIn } from '@/features/community/types';
import { useGames } from '@/features/games/store';
import { demoGames } from '@/features/points/demo';
import { scoreGames, type GamePoints, type PointsCheckIn, type PointsGame } from '@/features/points/rules';
import { toPointsGame } from '@/features/points/store';
import { ME_ID } from '@/features/profile/store';

type DemoHistory = { games: PointsGame[]; presence: PointsCheckIn[] };

const NO_DEMO: DemoHistory = { games: [], presence: [] };

// The demo regulars' games are paired once, like the points store's seed. Pairing again on every tick
// would invent new games as "here now" check-ins end, which the points store (Ranks, Wallet) never has.
let demoSeed: DemoHistory | undefined;

function seasonWindow(at: number) {
  const season = seasonAt(at);
  return { from: season.startsAt, to: season.endsAt };
}

function toPresence(c: CheckIn): PointsCheckIn {
  return { userId: c.user.id, courtId: c.courtId, from: c.createdAt, until: c.until, verified: c.verified };
}

/**
 * Demo only. Your own check-ins stay out of the pairing: a demo game with you in it would count
 * a game you never played or confirmed (your real games come from the games store).
 */
function demoHistory(presence: readonly PointsCheckIn[]): DemoHistory {
  if (!isDemo()) return NO_DEMO;
  demoSeed ??= demoGames(
    presence.filter((p) => p.userId !== ME_ID),
    Date.now(),
  );
  return demoSeed;
}

export function usePointsRecords(): GamePoints[] {
  const { checkIns } = useCommunity();
  const games = useGames();
  return useMemo(() => {
    const presence = checkIns.map(toPresence);
    const demo = demoHistory(presence);
    const mine = games.map(toPointsGame).filter((g): g is PointsGame => g?.confirmed === true);
    return scoreGames([...demo.games, ...mine], [...presence, ...demo.presence], seasonWindow);
  }, [checkIns, games]);
}
