/**
 * Design "17 Shop" (Shop.dc.html): cosmetics bought with your coins. Buying
 * takes the price off the same balance every screen shows and puts the item
 * on; what you wear shows on your avatar. Opened from the Wallet.
 *
 * TODO(backend): purchases stay on this phone (features/coins/wardrobe.ts).
 */
import { Stack } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { requireAccount } from '@/components/auth/require-account';
import { Banner, Toast } from '@/components/banner';
import { Chip } from '@/components/chip';
import { CoinBadge } from '@/components/coin-badge';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { DressedAvatar, wornPhrase } from '@/components/shop/dressed-avatar';
import { ShopItemCard } from '@/components/shop/shop-item-card';
import { SpotBadgeCard } from '@/components/shop/spot-badge-card';
import { useWornSpotBadge } from '@/components/shop/use-spot-badges';
import { useCoins } from '@/features/coins/hooks';
import { categoryLabel, itemInSentence, itemsIn, itemState, SHOP_CATEGORIES, type ShopCategory, type ShopItem } from '@/features/coins/shop-items';
import { buyItem, wearItem, useWardrobe, useWornItems } from '@/features/coins/wardrobe';
import { useT } from '@/features/i18n';
import { useMe } from '@/features/profile/store';
import { chunky, colors, radius, space, type } from '@/theme/tokens';

export default function ShopScreen() {
  const t = useT();
  const balance = useCoins();
  const wardrobe = useWardrobe();
  const [category, setCategory] = useState<ShopCategory>('outfits');
  const [toast, setToast] = useState<string | null>(null);
  const hideToast = () => setToast(null);
  const items = itemsIn(category);

  const buy = (item: ShopItem) => {
    if (!requireAccount()) return;
    const result = buyItem(item.id);
    if (result.ok) setToast(t('shop.nowWearing', { item: itemInSentence(item.id) }));
    else if (result.reason === 'not-enough-coins') setToast(t('shop.needMore', { count: item.price - balance }));
    // 'already-owned' and 'unknown-item': the card re-renders with the right button; nothing to tell.
  };
  const wear = (item: ShopItem) => {
    if (!requireAccount()) return;
    if (wearItem(item.id).ok) setToast(t('shop.nowWearing', { item: itemInSentence(item.id) }));
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen scroll contentStyle={{ gap: space.md }}>
        <Stack.Screen options={{ title: t('shop.title') }} />
        <ScreenHeader title={t('shop.title')} backLabel={t('shop.back')} right={<CoinBadge amount={balance} />} />
        <Banner text={t('shop.justLooks')} />
        <YouLook />

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {SHOP_CATEGORIES.map((c) => (
            <Chip key={c.id} label={categoryLabel(c.id)} selected={c.id === category} onPress={() => setCategory(c.id)} />
          ))}
        </View>

        <View style={{ gap: space.md }}>
          {pairs(items).map((row) => (
            <View key={row[0].id} style={{ flexDirection: 'row', gap: space.md }}>
              {row.map((item) => (
                <ShopItemCard
                  key={item.id}
                  item={item}
                  state={itemState(item, wardrobe, balance)}
                  balance={balance}
                  onBuy={() => buy(item)}
                  onWear={() => wear(item)}
                />
              ))}
              {row.length === 1 ? <View style={{ flex: 1 }} /> : null}
            </View>
          ))}
        </View>

        <View style={{ marginTop: 'auto' }}>
          <SpotBadgeCard />
        </View>
      </Screen>
      {toast ? <Toast message={toast} onHide={hideToast} /> : null}
    </View>
  );
}

/** You, wearing what you picked: the same avatar as on your rank row. */
function YouLook() {
  const t = useT();
  const me = useMe();
  const worn = wornPhrase(useWornItems(), useWornSpotBadge()?.badge);
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        borderRadius: radius.xl,
        borderCurve: 'continuous',
        backgroundColor: colors.card,
        boxShadow: chunky(3, colors.line),
        paddingVertical: space.snug,
        paddingHorizontal: space.cozy,
      }}
    >
      <DressedAvatar name={me.name} size={44} />
      <Text style={[type.chip, { flex: 1, color: worn ? colors.text : colors.muted }]}>
        {worn ? t('shop.youreWearing', { worn }) : t('shop.pickSomething')}
      </Text>
    </View>
  );
}

/** Two cards per row. */
function pairs<T>(list: readonly T[]): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < list.length; i += 2) rows.push(list.slice(i, i + 2));
  return rows;
}
