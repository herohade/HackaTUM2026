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

import { watchAccountEmail } from '@/features/auth/onboarding';
import { historyOf } from '@/features/coins/history';
import { coinLedgers, totalCoins } from '@/features/coins/ledger';
import {
  decideBuy,
  decideWear,
  EMPTY_WARDROBE,
  shopItem,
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

// ---------- kept on this phone, per account ----------
// What you bought and wear survives a restart (SQLite-backed localStorage, like the settings),
// under the account's email, so the next account on this phone starts with its own.
// TODO(backend): the server should keep it with the account, so it follows you to another phone.

const STORAGE_PREFIX = 'munich-sports.wardrobe.';
let owner: string | null = null;

function isPurchase(value: unknown): value is Wardrobe['purchases'][number] {
  if (typeof value !== 'object' || value === null) return false;
  const p = value as Record<string, unknown>;
  // An item the shop no longer has is dropped.
  return typeof p.itemId === 'string' && !!shopItem(p.itemId) && typeof p.price === 'number' && Number.isFinite(p.price) && p.price >= 0 && typeof p.at === 'number';
}

function loadWardrobe(email: string): Wardrobe {
  try {
    const saved: unknown = JSON.parse(globalThis.localStorage?.getItem(STORAGE_PREFIX + email) ?? 'null');
    if (typeof saved !== 'object' || saved === null) return EMPTY_WARDROBE;
    const { purchases, wearing } = saved as { purchases?: unknown; wearing?: unknown };
    if (!Array.isArray(purchases)) return EMPTY_WARDROBE;
    const bought = purchases.filter(isPurchase);
    const owned = new Set<string>(bought.map((p) => p.itemId));
    // Only what was bought can be worn, in its own category, whatever the file says.
    const worn = Object.fromEntries(
      Object.entries(typeof wearing === 'object' && wearing !== null ? wearing : {}).filter(
        ([category, itemId]) => typeof itemId === 'string' && owned.has(itemId) && shopItem(itemId)?.category === category,
      ),
    ) as Wardrobe['wearing'];
    return { purchases: bought, wearing: worn };
  } catch {
    // Unreadable storage: an empty wardrobe.
    return EMPTY_WARDROBE;
  }
}

function saveWardrobe() {
  if (!owner) return;
  try {
    globalThis.localStorage?.setItem(STORAGE_PREFIX + owner, JSON.stringify(store.get()));
  } catch {
    // Not saved; still there until the app restarts.
  }
}

/** The account was deleted: its wardrobe goes from this phone too. */
export function forgetWardrobe(email: string) {
  try {
    globalThis.localStorage?.removeItem(STORAGE_PREFIX + email);
  } catch {
    // Nothing to remove.
  }
}

watchAccountEmail((email) => {
  owner = email;
  store.set(email ? loadWardrobe(email) : EMPTY_WARDROBE);
});

// ---------- actions ----------

/** Buys an item and puts it on. Checks the balance here, not on the button that called it. */
export function buyItem(itemId: string): { ok: true } | { ok: false; reason: BuyRefusal } {
  const now = Date.now();
  const wardrobe = store.get();
  const decision = decideBuy(wardrobe, itemId, earnedCoins(now) - spentCoins(wardrobe.purchases), now);
  if (!decision.ok) return decision;
  store.set(decision.wardrobe);
  saveWardrobe();
  return { ok: true };
}

export function wearItem(itemId: string): { ok: true } | { ok: false; reason: WearRefusal } {
  const decision = decideWear(store.get(), itemId);
  if (!decision.ok) return decision;
  store.set(decision.wardrobe);
  saveWardrobe();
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
