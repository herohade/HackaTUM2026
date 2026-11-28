/**
 * "Lately" on the Wallet (design "16 Coins and community points"): what you
 * earned and spent, newest first. Pure.
 *
 * One row per game (its coins and community points together: "+15 points ·
 * +20 coins"), per visit (check-in and new-spot coins), per finished quest and
 * per purchase.
 */
import type { CoinEntry } from '@/features/coins/ledger';
import { QUESTS } from '@/features/coins/quests';
import { shopItem, type Purchase } from '@/features/coins/shop-items';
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
    const name = opponentName(gameId) ?? 'a buddy';
    const coinTotal = sum(entries);
    const pointTotal = gamePoints?.total ?? 0;
    const courtId = entries[0].courtId;
    return {
      key: `game:${gameId}`,
      at: entries[0].at,
      title: newBuddy ? `New buddy: ${name}` : `Game with ${name}`,
      where: courtId ? courtName(courtId) : 'a spot',
      amount: pointTotal > 0 ? `+${pointTotal} points · +${coinTotal} coins` : `+${coinTotal} coins`,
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
      title: entries.some((e) => e.reason === 'new-spot') ? 'Checked in at a new spot' : 'Checked in',
      where: courtName(courtId),
      amount: `+${sum(entries)} coins`,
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
      title: `Quest done: ${QUESTS.find((q) => q.id === e.questId)?.title ?? 'weekly quest'}`,
      where: 'weekly quest',
      amount: `+${e.amount} coins`,
      spent: false,
    }));
}

function purchaseRow(p: Purchase): ActivityRow {
  const name = shopItem(p.itemId)?.name ?? 'an item';
  return {
    key: `bought:${p.itemId}`,
    at: p.at,
    title: `Bought the ${lowerFirst(name)}`,
    where: 'shop',
    amount: `${p.price} coins spent`,
    spent: true,
  };
}

function sum(entries: readonly CoinEntry[]): number {
  return entries.reduce((s, e) => s + e.amount, 0);
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'long' });
const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

/** "Today", "Yesterday", "Monday" within the last week, else "2 Nov". */
export function dayLabel(at: number, now: number): string {
  const days = Math.round((startOfDay(now) - startOfDay(at)) / DAY);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return weekday.format(at);
  return date.format(at);
}
