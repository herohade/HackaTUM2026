/**
 * Community points, in memory: one record per game, written the moment its
 * result is confirmed (games/store.ts calls `recordGamePoints`), so a game is
 * scored once, against the history at that time. The rules are in rules.ts,
 * the totals and Ranks scopes in standings.ts; this file adapts the app's
 * games and check-ins to them and offers hooks for Result, Wallet and Ranks.
 *
 * Coins stay in features/coins; nothing here touches them.
 *
 * TODO(backend): the server scores the game when the second result arrives
 * and sends the record (it knows everyone's check-ins; this phone only knows
 * the ones it has seen). Until then the records live on this phone and reset
 * on restart, like every store (see store/create-store.ts).
 */
import { useCallback, useEffect, useMemo } from 'react';

import { seasonAt } from '@/features/coins/season';
import { getCommunity, isDemo, useCommunity, useNow } from '@/features/community/store';
import type { CheckIn } from '@/features/community/types';
import { useCourts } from '@/features/courts/use-courts';
import { districtOfCourt, type DistrictId } from '@/features/districts/districts';
import { confirmedScore, playedAt, type Game } from '@/features/games/results';
import { demoGames } from '@/features/points/demo';
import {
  communityPoints,
  nextWeeklyReset,
  scoreGames,
  type GamePoints,
  type PlayerPoints,
  type PointsCheckIn,
  type PointsGame,
  type Window,
} from '@/features/points/rules';
import {
  cityDistricts,
  districtSpots,
  myPoints,
  myPointsLog,
  spotRegulars,
  weekWith,
  type DistrictRow,
  type MyGamePoints,
  type MyPoints,
  type PlayerRow,
  type SpotRow,
} from '@/features/points/standings';
import { ME_ID } from '@/features/profile/store';
import { createStore, useStore } from '@/features/store/create-store';

type State = {
  records: GamePoints[];
  /** Demo only: the check-ins the demo regulars had during their games (see demo.ts). */
  demoPresence: PointsCheckIn[];
  demoSeeded: boolean;
};

const store = createStore<State>({ records: [], demoPresence: [], demoSeeded: false });

/** "Lately" on the Wallet: bounded, the log grows with every game. */
const LOG_LIMIT = 20;

// ---------- recording ----------

/**
 * Scores a game once both players confirmed the same result. Does nothing for
 * other games, and returns the existing record when the game was scored before.
 */
export function recordGamePoints(game: Game): GamePoints | undefined {
  const pointsGame = toPointsGame(game);
  if (!pointsGame?.confirmed) return undefined;
  seedDemoPoints();
  const { records } = store.get();
  const existing = records.find((r) => r.gameId === game.id);
  if (existing) return existing;
  const history = { checkIns: rulesCheckIns(getCommunity().checkIns), records };
  const record = communityPoints(pointsGame, history, seasonWindow(pointsGame.playedAt));
  store.set({ records: [...records, record] });
  return record;
}

export function toPointsGame(game: Game): PointsGame | undefined {
  const at = playedAt(game);
  if (at === undefined) return undefined;
  return {
    id: game.id,
    courtId: game.courtId,
    players: [game.players[0].id, game.players[1].id],
    startedAt: game.createdAt,
    playedAt: at,
    confirmed: confirmedScore(game) !== undefined,
  };
}

function rulesCheckIns(checkIns: readonly CheckIn[]): PointsCheckIn[] {
  const own = checkIns.map((c) => ({ userId: c.user.id, courtId: c.courtId, from: c.createdAt, until: c.until, verified: c.verified }));
  return [...own, ...store.get().demoPresence];
}

function seasonWindow(at: number): Window {
  const season = seasonAt(at);
  return { from: season.startsAt, to: season.endsAt };
}

/**
 * Demo mode: scores the demo regulars' games once, before any of yours. Your
 * own check-ins stay out of the pairing (the seed runs lazily, so a finished
 * visit of yours would otherwise get a made-up confirmed game), but stay in
 * the history the games are scored against.
 */
function seedDemoPoints() {
  if (!isDemo() || store.get().demoSeeded) return;
  const checkIns = rulesCheckIns(getCommunity().checkIns);
  const regulars = checkIns.filter((c) => c.userId !== ME_ID);
  const { games, presence } = demoGames(regulars, Date.now());
  const records = scoreGames(games, [...checkIns, ...presence], seasonWindow, store.get().records);
  store.set({ records, demoPresence: presence, demoSeeded: true });
}

// ---------- hooks ----------

function useRecords(): GamePoints[] {
  const { records } = useStore(store);
  const { seeded } = useCommunity();
  useEffect(() => {
    if (seeded) seedDemoPoints();
  }, [seeded]);
  return records;
}

function useSeasonWindow(): Window {
  const now = useNow(60000);
  const { startsAt, endsAt } = seasonAt(now);
  return useMemo(() => ({ from: startsAt, to: endsAt }), [startsAt, endsAt]);
}

/** Your community points today, this week (Monday reset, Berlin) and this season, with the buddies and spots behind them. */
export function useMyCommunityPoints(): MyPoints {
  const records = useRecords();
  const now = useNow(60000);
  const season = useSeasonWindow();
  return useMemo(() => myPoints(records, ME_ID, now, season), [records, now, season]);
}

/** Your latest counted games, newest first (Wallet, "Lately"). */
export function useMyPointsLog(): MyGamePoints[] {
  const records = useRecords();
  return useMemo(() => myPointsLog(records, ME_ID, LOG_LIMIT), [records]);
}

/**
 * One game's community points: `record` says whether it counted (and why
 * not), `mine` is your share. Undefined until the result is confirmed.
 */
export function useGamePoints(gameId: string | undefined): { record?: GamePoints; mine?: PlayerPoints } {
  const records = useRecords();
  return useMemo(() => {
    const record = records.find((r) => r.gameId === gameId);
    const mine = record?.kind === 'counted' ? record.players.find((p) => p.userId === ME_ID) : undefined;
    return { record, mine };
  }, [records, gameId]);
}

/** "You and Lena this week": your counted games with them since Monday, and when the week resets. */
export function useWeekWith(opponentId: string | undefined): { games: MyGamePoints[]; resetsAt: number } {
  const records = useRecords();
  const now = useNow(60000);
  return useMemo(
    () => ({ games: opponentId ? weekWith(records, ME_ID, opponentId, now) : [], resetsAt: nextWeeklyReset(now) }),
    [records, opponentId, now],
  );
}

/** Ranks, "My spot": the regulars of `courtId` this season. Names via `useUsersById` (coins/hooks). */
export function useSpotRegulars(courtId: string | undefined): PlayerRow[] {
  const records = useRecords();
  const season = useSeasonWindow();
  return useMemo(() => (courtId ? spotRegulars(records, courtId, season) : []), [records, courtId, season]);
}

/** Ranks, district scope: the spots in `district`, by points per active regular. */
export function useDistrictSpots(district: DistrictId | undefined): SpotRow[] {
  const records = useRecords();
  const season = useSeasonWindow();
  const districtOf = useCourtDistrict();
  return useMemo(
    () => (district === undefined ? [] : districtSpots(records, district, districtOf, season)),
    [records, district, districtOf, season],
  );
}

/** Ranks, "Munich": districts by the points earned at their spots. */
export function useCityDistricts(): DistrictRow<DistrictId>[] {
  const records = useRecords();
  const season = useSeasonWindow();
  const districtOf = useCourtDistrict();
  return useMemo(() => cityDistricts(records, districtOf, season), [records, districtOf, season]);
}

/** courtId → the district it lies in; undefined for courts not in the map data. */
function useCourtDistrict(): (courtId: string) => DistrictId | undefined {
  const { data } = useCourts();
  const byId = useMemo(() => new Map((data ?? []).map((c) => [c.id, c])), [data]);
  return useCallback(
    (courtId: string) => {
      const court = byId.get(courtId);
      return court ? districtOfCourt(court).id : undefined;
    },
    [byId],
  );
}
