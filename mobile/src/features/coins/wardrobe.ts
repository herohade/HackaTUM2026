/**
 * What you bought in the shop and what you wear, in memory. The rules are in
 * shop-items.ts; your balance is the coins you earned (ledger.ts) minus what
 * you spent here, so `useCoins` shows the same number on every screen.
 *
 * TODO(backend): the server keeps purchases with the account and checks the
 * balance itself; until then they live on this phone and reset on restart,
 * like the history the coins are earned from (see store/create-store.ts).
 */
import { useMemo } from 'react';

import { historyOf } from '@/features/coins/history';
import { coinLedgers, totalCoins } from '@/features/coins/ledger';
import {
  decideBuy,
  decideWear,
  EMPTY_WARDROBE,
  spentCoins,
  wornItems,
  type BuyRefusal,
  type ShopCategory,
  type ShopItem,
  type Wardrobe,
  type WearRefusal,
} from '@/features/coins/shop-items';
import { getCommunity } from '@/features/community/store';
import { getGames } from '@/features/games/store';
import { ME_ID } from '@/features/profile/store';
import { createStore, useStore } from '@/features/store/create-store';

const store = createStore<Wardrobe>(EMPTY_WARDROBE);

// ---------- actions ----------

/** Buys an item and puts it on. Checks the balance here, not on the button that called it. */
export function buyItem(itemId: string): { ok: true } | { ok: false; reason: BuyRefusal } {
  const now = Date.now();
  const wardrobe = store.get();
  const decision = decideBuy(wardrobe, itemId, earnedCoins(now) - spentCoins(wardrobe.purchases), now);
  if (!decision.ok) return decision;
  store.set(decision.wardrobe);
  return { ok: true };
}

export function wearItem(itemId: string): { ok: true } | { ok: false; reason: WearRefusal } {
  const decision = decideWear(store.get(), itemId);
  if (!decision.ok) return decision;
  store.set(decision.wardrobe);
  return { ok: true };
}

/** Your coins earned so far, from the same ledger the screens use. */
function earnedCoins(now: number): number {
  const { checkIns, openHours } = getCommunity();
  const mine = historyOf({ checkIns, games: getGames(), openHours }, ME_ID);
  return totalCoins(coinLedgers(mine, now).get(ME_ID));
}

// ---------- hooks ----------

export function useWardrobe(): Wardrobe {
  return useStore(store);
}

/** Coins spent in the shop; `useCoins` takes them off your balance. */
export function useSpentCoins(): number {
  const { purchases } = useStore(store);
  return useMemo(() => spentCoins(purchases), [purchases]);
}

/** What you wear, by category: shown on your avatar. */
export function useWornItems(): Partial<Record<ShopCategory, ShopItem>> {
  const wardrobe = useStore(store);
  return useMemo(() => wornItems(wardrobe), [wardrobe]);
}
