/**
 * Coins on the map sheet ("+10 coins for check-in") and on "Nobody here yet"
 * ("You still get 10 coins for showing up"). Pure.
 *
 * The preview runs the real ledger with and without a hypothetical check-in,
 * so the coin rules (once per spot per day, new spots, quests) live only in
 * ledger.ts and the number shown is the number you'd get.
 */
import { historyOf, type History } from '@/features/coins/history';
import { coinLedgers, totalCoins, type CoinEntry } from '@/features/coins/ledger';
import type { CheckIn, User } from '@/features/community/types';
import { MINUTE } from '@/features/time/week';

/** Coins a verified check-in by `me` at `courtId`, starting `now`, would add. */
export function checkInCoinPreview(history: History, me: User, courtId: string, now: number, minutes: number): number {
  const mine = historyOf(history, me.id);
  const hypothetical: CheckIn = { id: 'preview', courtId, user: me, createdAt: now, until: now + minutes * MINUTE, verified: true };
  const before = totalCoins(coinLedgers(mine, now).get(me.id));
  const after = totalCoins(coinLedgers({ ...mine, checkIns: [...mine.checkIns, hypothetical] }, now).get(me.id));
  return after - before;
}

/**
 * Coins a check-in earned: its check-in and new-spot coins plus any quest it
 * completed (both are stamped with the check-in's time).
 */
export function coinsFromCheckIn(entries: CoinEntry[], checkIn: CheckIn): number {
  return totalCoins(
    entries.filter((e) => e.at === checkIn.createdAt && (e.courtId === checkIn.courtId || e.reason === 'quest')),
  );
}
