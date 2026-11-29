import { Pressable, Text, View } from 'react-native';

import { Wobble } from '@/components/motion';
import { ITEM_LOOKS } from '@/components/shop/item-looks';
import { tap } from '@/components/tap';
import { itemInSentence, itemName, type ItemState, type ShopItem } from '@/features/coins/shop-items';
import { type T, useT } from '@/features/i18n';
import { chunky, colors, insetShade, radius, space, type } from '@/theme/tokens';

const BUTTON: Record<ItemState, { bg: string; fg: string }> = {
  buyable: { bg: colors.orange, fg: colors.text },
  wearing: { bg: colors.mintSoft, fg: colors.tealDeep },
  owned: { bg: colors.primarySoft, fg: colors.primaryText },
  'too-expensive': { bg: colors.divider, fg: colors.body },
};

function buttonLabel(t: T, item: ShopItem, state: ItemState): string {
  switch (state) {
    case 'wearing':
      return t('shop.wearing');
    case 'owned':
      return t('shop.wearIt');
    case 'buyable':
      return t('shop.price', { count: item.price });
    case 'too-expensive':
      return t('shop.priceKeepPlaying', { count: item.price });
  }
}

function spokenHint(t: T, item: ShopItem, state: ItemState, balance: number): string | undefined {
  if (state === 'buyable') return t('shop.buyHint', { item: itemInSentence(item.id), count: item.price });
  if (state === 'too-expensive') return t('shop.needMore', { count: item.price - balance });
  if (state === 'owned') return t('shop.putsItOn');
  return undefined;
}

/** "Wearing" and "keep playing" do nothing, as in the design. */
function actionFor(state: ItemState, onBuy: () => void, onWear: () => void): (() => void) | undefined {
  if (state === 'buyable') return onBuy;
  if (state === 'owned') return onWear;
  return undefined;
}

type Props = { item: ShopItem; state: ItemState; balance: number; onBuy: () => void; onWear: () => void };

/** One item: its wiggling shape on a tinted tile, its name, and the buy / wear button. */
export function ShopItemCard({ item, state, balance, onBuy, onWear }: Props) {
  const t = useT();
  const name = itemName(item.id);
  const look = ITEM_LOOKS[item.id];
  const button = BUTTON[state];
  const action = actionFor(state, onBuy, onWear);
  const [tl, tr, br, bl] = look.radii;

  return (
    <View
      style={{
        flex: 1,
        borderRadius: radius.xxl,
        borderCurve: 'continuous',
        backgroundColor: colors.card,
        boxShadow: chunky(4, colors.line),
        overflow: 'hidden',
      }}
    >
      <View aria-hidden style={{ height: 92, backgroundColor: look.tile, alignItems: 'center', justifyContent: 'center' }}>
        <Wobble degrees={4} duration={2600}>
          <View
            style={{
              width: look.width,
              height: look.height,
              borderTopLeftRadius: tl,
              borderTopRightRadius: tr,
              borderBottomRightRadius: br,
              borderBottomLeftRadius: bl,
              backgroundColor: look.color,
              boxShadow: insetShade(-6, -7, look.shade),
            }}
          />
        </Wobble>
      </View>
      <View style={{ paddingTop: space.snug, paddingHorizontal: space.md, paddingBottom: space.md, gap: space.sm, flexGrow: 1 }}>
        <Text style={[type.label, { color: colors.text }]}>{name}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${name}: ${buttonLabel(t, item, state)}`}
          accessibilityHint={spokenHint(t, item, state, balance)}
          aria-disabled={state === 'too-expensive'}
          disabled={action === undefined}
          onPress={() => {
            if (!action) return;
            tap();
            action();
          }}
          style={({ pressed }) => ({
            marginTop: 'auto',
            minHeight: 44,
            paddingHorizontal: space.sm,
            borderRadius: radius.sm,
            borderCurve: 'continuous',
            backgroundColor: button.bg,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Text style={[type.chip, { color: button.fg, textAlign: 'center' }]}>{buttonLabel(t, item, state)}</Text>
        </Pressable>
      </View>
    </View>
  );
}
