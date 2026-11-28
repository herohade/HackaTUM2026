/**
 * The shop (design "17 Shop"): cosmetics only, bought with coins. Nothing here
 * changes how anyone scores (README, "Fair play": coins are for looks). Pure.
 *
 * You wear one item per category; it shows on your avatar
 * (components/shop/dressed-avatar.tsx). How each item looks lives in
 * components/shop/item-looks.ts.
 */

export type ShopCategory = 'outfits' | 'gear' | 'badges';

export const SHOP_CATEGORIES: readonly { id: ShopCategory; label: string }[] = [
  { id: 'outfits', label: 'Outfits' },
  { id: 'gear', label: 'Paddles and balls' },
  { id: 'badges', label: 'Badges' },
];

export const SHOP_ITEMS = [
  { id: 'teal-sweatband', category: 'outfits', name: 'Teal sweatband', price: 80 },
  { id: 'star-cap', category: 'outfits', name: 'Star cap', price: 120 },
  { id: 'golden-shoes', category: 'outfits', name: 'Golden shoes', price: 200 },
  { id: 'wiesn-hat', category: 'outfits', name: 'Wiesn hat', price: 900 },
  { id: 'glow-ball', category: 'gear', name: 'Glow ball', price: 60 },
  { id: 'mint-grip', category: 'gear', name: 'Mint grip tape', price: 90 },
  { id: 'coral-paddle', category: 'gear', name: 'Coral paddle', price: 150 },
  { id: 'night-ball', category: 'gear', name: 'Night streetball', price: 180 },
  { id: 'early-bird', category: 'badges', name: 'Early bird badge', price: 100 },
  { id: 'night-owl', category: 'badges', name: 'Night owl badge', price: 100 },
  { id: 'rainy-day', category: 'badges', name: 'Rainy day badge', price: 140 },
  { id: 'isar-badge', category: 'badges', name: 'Isar badge', price: 250 },
] as const satisfies readonly { id: string; category: ShopCategory; name: string; price: number }[];

export type ShopItem = (typeof SHOP_ITEMS)[number];
export type ShopItemId = ShopItem['id'];

export function shopItem(id: string): ShopItem | undefined {
  return SHOP_ITEMS.find((item) => item.id === id);
}

export function itemsIn(category: ShopCategory): ShopItem[] {
  return SHOP_ITEMS.filter((item) => item.category === category);
}

// ---------- your wardrobe ----------

export type Purchase = { itemId: ShopItemId; price: number; at: number };

export type Wardrobe = {
  purchases: readonly Purchase[];
  /** What you wear, one item per category. */
  wearing: Partial<Record<ShopCategory, ShopItemId>>;
};

export const EMPTY_WARDROBE: Wardrobe = { purchases: [], wearing: {} };

export function spentCoins(purchases: readonly Purchase[]): number {
  return purchases.reduce((sum, p) => sum + p.price, 0);
}

export function owns(wardrobe: Wardrobe, itemId: ShopItemId): boolean {
  return wardrobe.purchases.some((p) => p.itemId === itemId);
}

/** What an item's button shows: "Wearing", "Wear it", "80 coins", or "900 coins · keep playing". */
export type ItemState = 'wearing' | 'owned' | 'buyable' | 'too-expensive';

export function itemState(item: ShopItem, wardrobe: Wardrobe, balance: number): ItemState {
  if (wardrobe.wearing[item.category] === item.id) return 'wearing';
  if (owns(wardrobe, item.id)) return 'owned';
  return balance >= item.price ? 'buyable' : 'too-expensive';
}

export type BuyRefusal = 'unknown-item' | 'already-owned' | 'not-enough-coins';
export type BuyDecision = { ok: true; wardrobe: Wardrobe } | { ok: false; reason: BuyRefusal };

/** Buying deducts the price and puts the item on, as in the design. */
export function decideBuy(wardrobe: Wardrobe, itemId: string, balance: number, now: number): BuyDecision {
  const item = shopItem(itemId);
  if (!item) return { ok: false, reason: 'unknown-item' };
  if (owns(wardrobe, item.id)) return { ok: false, reason: 'already-owned' };
  if (balance < item.price) return { ok: false, reason: 'not-enough-coins' };
  return {
    ok: true,
    wardrobe: {
      purchases: [...wardrobe.purchases, { itemId: item.id, price: item.price, at: now }],
      wearing: { ...wardrobe.wearing, [item.category]: item.id },
    },
  };
}

export type WearRefusal = 'unknown-item' | 'not-owned';
export type WearDecision = { ok: true; wardrobe: Wardrobe } | { ok: false; reason: WearRefusal };

export function decideWear(wardrobe: Wardrobe, itemId: string): WearDecision {
  const item = shopItem(itemId);
  if (!item) return { ok: false, reason: 'unknown-item' };
  if (!owns(wardrobe, item.id)) return { ok: false, reason: 'not-owned' };
  return { ok: true, wardrobe: { ...wardrobe, wearing: { ...wardrobe.wearing, [item.category]: item.id } } };
}

/** The items you wear, by category, for your avatar. */
export function wornItems(wardrobe: Wardrobe): Partial<Record<ShopCategory, ShopItem>> {
  const out: Partial<Record<ShopCategory, ShopItem>> = {};
  for (const { id: category } of SHOP_CATEGORIES) {
    const id = wardrobe.wearing[category];
    const item = id === undefined ? undefined : shopItem(id);
    if (item) out[category] = item;
  }
  return out;
}
