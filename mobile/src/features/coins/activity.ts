/**
 * "Lately" on the Wallet (design "16 Coins and community points"): what you
 * earned and spent, newest first. Pure.
 *
 * One row per game (its coins and community points together: "+15 points ·
 * +20 coins"), per visit (check-in and new-spot coins), per finished quest and
 * per purchase.
 */
import type { CoinEntry } from '@/features/coins/ledger';
import { itemInSentence, shopItem, type Purchase } from '@/features/coins/shop-items';
import { questName, shortDate } from '@/features/home/home-feed';
import { dateFormat, t } from '@/features/i18n';
import type { MyGamePoints } from '@/features/points/standings';
import { DAY, startOfDay } from '@/features/time/week';

export type ActivityRow = {
  key: string;
  at: number;
  title: string;
  /** "Westpark tables", "shop", "weekly quest". */
  where: string;
  /** "+15 points · +20 coins", "80 coins spent". */
  amount: string;
  spent: boolean;
};

export type ActivityInput = {
  /** Your coin entries, any order. */
  coins: readonly CoinEntry[];
  /** Your counted games' community points. */
  points: readonly MyGamePoints[];
  purchases: readonly Purchase[];
  /** gameId → the other player's name, for "New buddy: Jonas". */
  opponentName: (gameId: string) => string | undefined;
  courtName: (courtId: string) => string;
};

export function walletActivity(input: ActivityInput, limit: number): ActivityRow[] {
  const rows = [...gameRows(input), ...visitRows(input), ...questRows(input.coins), ...input.purchases.map(purchaseRow)];
  return rows.sort((a, b) => b.at - a.at).slice(0, limit);
}

function gameRows({ coins, points, opponentName, courtName }: ActivityInput): ActivityRow[] {
  const byGame = new Map<string, CoinEntry[]>();
  for (const e of coins) {
    if (e.gameId === undefined) continue;
    byGame.set(e.gameId, [...(byGame.get(e.gameId) ?? []), e]);
  }
  return [...byGame].map(([gameId, entries]) => {
    const gamePoints = points.find((p) => p.gameId === gameId);
    const newBuddy = entries.some((e) => e.reason === 'new-buddy') || gamePoints?.lines.some((l) => l.reason === 'new-buddy');
    const name = opponentName(gameId) ?? t('activity.aBuddy');
    const coinTotal = sum(entries);
    const pointTotal = gamePoints?.total ?? 0;
    const courtId = entries[0].courtId;
    const coinsText = t('activity.plusCoins', { count: coinTotal });
    return {
      key: `game:${gameId}`,
      at: entries[0].at,
      title: newBuddy ? t('activity.newBuddy', { name }) : t('activity.gameWith', { name }),
      where: courtId ? courtName(courtId) : t('feed.aSpot'),
      amount: pointTotal > 0 ? `${t('activity.plusPoints', { count: pointTotal })} · ${coinsText}` : coinsText,
      spent: false,
    };
  });
}

/** Check-in and new-spot coins of one check-in share its time and court. */
function visitRows({ coins, courtName }: ActivityInput): ActivityRow[] {
  const byVisit = new Map<string, CoinEntry[]>();
  for (const e of coins) {
    if ((e.reason !== 'check-in' && e.reason !== 'new-spot') || e.courtId === undefined) continue;
    const key = `${e.courtId}@${e.at}`;
    byVisit.set(key, [...(byVisit.get(key) ?? []), e]);
  }
  return [...byVisit].map(([key, entries]) => {
    const courtId = entries[0].courtId ?? '';
    return {
      key: `visit:${key}`,
      at: entries[0].at,
      title: entries.some((e) => e.reason === 'new-spot') ? t('activity.newSpot') : t('activity.checkedIn'),
      where: courtName(courtId),
      amount: t('activity.plusCoins', { count: sum(entries) }),
      spent: false,
    };
  });
}

function questRows(coins: readonly CoinEntry[]): ActivityRow[] {
  return coins
    .filter((e) => e.reason === 'quest')
    .map((e) => ({
      key: e.key,
      at: e.at,
      title: t('feed.questDone', { name: e.questId ? questName(e.questId) : t('activity.weeklyQuest') }),
      where: t('activity.weeklyQuest'),
      amount: t('activity.plusCoins', { count: e.amount }),
      spent: false,
    }));
}

function purchaseRow(p: Purchase): ActivityRow {
  const item = shopItem(p.itemId);
  return {
    key: `bought:${p.itemId}`,
    at: p.at,
    title: t('activity.bought', { item: item ? itemInSentence(item.id) : t('activity.anItem') }),
    where: t('activity.shop'),
    amount: t('activity.coinsSpent', { count: p.price }),
    spent: true,
  };
}

function sum(entries: readonly CoinEntry[]): number {
  return entries.reduce((s, e) => s + e.amount, 0);
}

/** "Today", "Yesterday", "Monday" within the last week, else "2 Nov". */
export function dayLabel(at: number, now: number): string {
  const days = Math.round((startOfDay(now) - startOfDay(at)) / DAY);
  if (days <= 0) return t('day.today');
  if (days === 1) return t('day.yesterday');
  if (days < 7) return dateFormat({ weekday: 'long' }).format(at);
  return shortDate(at);
}
