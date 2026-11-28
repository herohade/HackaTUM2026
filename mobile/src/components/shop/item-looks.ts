/**
 * How each shop item looks: the placeholder shape on its tile (Shop.dc.html),
 * and the colour it adds to your avatar. Every shop item needs one (the
 * Record makes a missing look a type error).
 */
import type { ShopItemId } from '@/features/coins/shop-items';
import { colors } from '@/theme/tokens';

export type ItemLook = {
  tile: string;
  color: string;
  shade: string;
  width: number;
  height: number;
  /** Corner radii: top-left, top-right, bottom-right, bottom-left. */
  radii: readonly [number, number, number, number];
};

const round = (size: number) => [size / 2, size / 2, size / 2, size / 2] as const;
const BADGE = 52;

export const ITEM_LOOKS: Record<ShopItemId, ItemLook> = {
  'teal-sweatband': { tile: colors.mintSoft, color: colors.teal, shade: colors.tealDeep, width: 84, height: 30, radii: [15, 15, 15, 15] },
  'star-cap': { tile: colors.primarySoft, color: colors.primary, shade: colors.primaryShadow, width: 70, height: 48, radii: [35, 35, 10, 10] },
  'golden-shoes': { tile: colors.orangeSoft, color: colors.orange, shade: colors.orangeShadow, width: 78, height: 36, radii: [18, 26, 12, 12] },
  'wiesn-hat': { tile: colors.coralSoft, color: colors.coral, shade: colors.coralDeep, width: 64, height: 56, radii: [32, 32, 8, 8] },
  'glow-ball': { tile: colors.orangeSoft, color: colors.orangeLight, shade: colors.orangeDeep, width: 44, height: 44, radii: round(44) },
  'mint-grip': { tile: colors.mintSoft, color: colors.mint, shade: colors.mintShadow, width: 76, height: 24, radii: [12, 12, 12, 12] },
  'coral-paddle': { tile: colors.coralSoft, color: colors.coral, shade: colors.coralDeep, width: 58, height: 62, radii: [29, 29, 26, 26] },
  'night-ball': { tile: colors.primarySoft, color: colors.lilac, shade: colors.primaryDeep, width: 56, height: 56, radii: round(56) },
  'early-bird': { tile: colors.orangeSoft, color: colors.orange, shade: colors.orangeShadow, width: BADGE, height: BADGE, radii: round(BADGE) },
  'night-owl': { tile: colors.primarySoft, color: colors.primary, shade: colors.primaryShadow, width: BADGE, height: BADGE, radii: round(BADGE) },
  'rainy-day': { tile: colors.mintSoft, color: colors.teal, shade: colors.tealDeep, width: BADGE, height: BADGE, radii: round(BADGE) },
  'isar-badge': { tile: colors.coralSoft, color: colors.coral, shade: colors.coralDeep, width: BADGE, height: BADGE, radii: round(BADGE) },
};
