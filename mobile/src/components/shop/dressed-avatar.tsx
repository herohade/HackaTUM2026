import { View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { ITEM_LOOKS } from '@/components/shop/item-looks';
import type { ShopCategory, ShopItem } from '@/features/coins/shop-items';
import { useWornItems } from '@/features/coins/wardrobe';
import { ME_ID } from '@/features/profile/store';
import { colors } from '@/theme/tokens';

type Props = { name: string; size?: number };

/**
 * Your avatar wearing what you picked in the shop: the outfit's colour as a
 * ring, your badge as a dot bottom right, your paddle or ball bottom left.
 * Without anything on it looks like a plain `Avatar` with a white ring.
 * Decorative, like `Avatar`: put your name in text next to it.
 */
export function DressedAvatar({ name, size = 40 }: Props) {
  const worn = useWornItems();
  const ring = Math.max(3, Math.round(size / 14));
  const dot = Math.max(12, Math.round(size * 0.34));
  const outfit = worn.outfits ? ITEM_LOOKS[worn.outfits.id] : undefined;
  return (
    <View
      aria-hidden
      style={{
        width: size + ring * 2,
        height: size + ring * 2,
        borderRadius: size / 2 + ring,
        borderWidth: ring,
        borderColor: outfit?.color ?? colors.card,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Avatar name={name} id={ME_ID} size={size} />
      <WornDot item={worn.badges} size={dot} side="right" />
      <WornDot item={worn.gear} size={dot} side="left" />
    </View>
  );
}

function WornDot({ item, size, side }: { item: ShopItem | undefined; size: number; side: 'left' | 'right' }) {
  if (!item) return null;
  const look = ITEM_LOOKS[item.id];
  return (
    <View
      style={{
        position: 'absolute',
        bottom: -size / 4,
        [side]: -size / 4,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: look.color,
        borderWidth: 2,
        borderColor: colors.card,
      }}
    />
  );
}

/** "the star cap and the early bird badge": what you wear, for spoken labels. */
export function wornPhrase(worn: Partial<Record<ShopCategory, ShopItem>>): string | undefined {
  const names = [worn.outfits, worn.gear, worn.badges].filter((i) => i !== undefined).map((i) => `the ${i.name.toLowerCase()}`);
  if (names.length === 0) return undefined;
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
