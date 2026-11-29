/**
 * Hooks for coins, quests, seasons, ranks and "held by". They combine the
 * community and games stores and call the pure functions in this folder.
 */
import { useEffect, useMemo } from 'react';

import type { History } from '@/features/coins/history';
import { usersById } from '@/features/coins/history';
import { coinLedgers, totalCoins, type CoinEntry } from '@/features/coins/ledger';
import { weeklyQuests, type QuestProgress } from '@/features/coins/quests';
import { seasonAt, type Season } from '@/features/coins/season';
import { useSpentCoins } from '@/features/coins/wardrobe';
import { useCommunity, useNow } from '@/features/community/store';
import { holdersBetween, holdersForWeek, type Hold } from '@/features/districts/held-by';
import { useGames } from '@/features/games/store';
import { hasFeedItem, pushFeed } from '@/features/notifications/store';
import { ME_ID, useMe } from '@/features/profile/store';
import { startOfWeek, WEEK } from '@/features/time/week';

function useHistory(): History {
  const { checkIns, openHours } = useCommunity();
  const games = useGames();
  return useMemo(() => ({ checkIns, games, openHours }), [checkIns, games, openHours]);
}

/**
 * userId → coin entries, for everyone. Recomputed when the history changes and
 * once a minute, so an open-hour quest completes once the open hour has begun.
 */
function useLedgers(): Map<string, CoinEntry[]> {
  const history = useHistory();
  const now = useNow(60000);
  return useMemo(() => coinLedgers(history, now), [history, now]);
}

/** Your coin entries, newest first: why each coin was earned. */
export function useMyLedger(): CoinEntry[] {
  const ledgers = useLedgers();
  return useMemo(() => [...(ledgers.get(ME_ID) ?? [])].reverse(), [ledgers]);
}

/** Your coin balance: earned minus spent in the shop. Every screen shows this number. */
export function useCoins(): number {
  const ledgers = useLedgers();
  const spent = useSpentCoins();
  return useMemo(() => totalCoins(ledgers.get(ME_ID)) - spent, [ledgers, spent]);
}

/** This week's quests and your progress. */
export function useQuests(): QuestProgress[] {
  const history = useHistory();
  const now = useNow();
  const weekStart = startOfWeek(now);
  return useMemo(() => weeklyQuests(ME_ID, history, weekStart, now), [history, weekStart, now]);
}

export function useSeason(): Season {
  const now = useNow(60000);
  return seasonAt(now);
}

/** Everyone seen in check-ins and games, by id (names and teams for rank rows). Includes you. */
export function useUsersById() {
  const history = useHistory();
  const me = useMe();
  return useMemo(() => new Map(usersById(history)).set(ME_ID, me), [history, me]);
}

/** courtId → the district holding it this week. */
export function useHolders(): Map<string, Hold> {
  const { checkIns } = useCommunity();
  const now = useNow(60000);
  const weekStart = startOfWeek(now);
  return useMemo(() => holdersForWeek(checkIns, weekStart), [checkIns, weekStart]);
}

/** Who held each court last week, to tell "Schwabing took Theresienwiese". */
export function useLastWeekHolders(): Map<string, Hold> {
  const { checkIns } = useCommunity();
  const now = useNow(60000);
  const weekStart = startOfWeek(now);
  return useMemo(() => holdersBetween(checkIns, weekStart - WEEK, weekStart), [checkIns, weekStart]);
}

/** Puts "Quest done" into the feed when one of your quests completes. Mount once (root layout). */
export function useQuestNotifications() {
  const quests = useQuests();
  const weekStart = startOfWeek(useNow());
  useEffect(() => {
    for (const q of quests) {
      if (!q.done || q.completedAt === undefined || q.completedAt < weekStart) continue;
      const already = hasFeedItem((i) => i.kind === 'quest-done' && i.questId === q.id && i.at >= weekStart);
      if (!already) pushFeed({ kind: 'quest-done', questId: q.id, coins: q.reward }, q.completedAt);
    }
  }, [quests, weekStart]);
}
