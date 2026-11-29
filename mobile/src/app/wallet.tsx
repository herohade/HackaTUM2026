/**
 * Design "16 Coins and community points" (Wallet.dc.html): your coins (yours,
 * for the shop) next to your community points (shared, for the ranks), how
 * each is earned, and what happened lately. Opened from the coin badge on Home
 * and from "How points work" on Ranks.
 */
import { router, Stack } from 'expo-router';
import { Text, View } from 'react-native';

import { OsmCredit } from '@/components/match-result-dispute/osm-credit';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { ActivityList } from '@/components/wallet/activity-list';
import { CurrencyTile, TileButton } from '@/components/wallet/currency-tile';
import { EarnList } from '@/components/wallet/earn-list';
import { useWalletActivity } from '@/components/wallet/use-wallet';
import { formatPoints } from '@/features/coins/ranks-board';
import { useCoins } from '@/features/coins/hooks';
import { useT } from '@/features/i18n';
import { POINTS } from '@/features/points/rules';
import { useMyCommunityPoints } from '@/features/points/store';
import { colors, space, type } from '@/theme/tokens';

export default function WalletScreen() {
  const t = useT();
  const coins = useCoins();
  const points = useMyCommunityPoints();
  const activity = useWalletActivity();
  const today = points.today > 0 ? ` ${t('wallet.today', { count: points.today })}` : '';

  return (
    <Screen scroll contentStyle={{ gap: space.cozy }}>
      <Stack.Screen options={{ title: t('wallet.title') }} />
      <ScreenHeader title={t('wallet.title')} backLabel={t('common.back')} />

      <View style={{ flexDirection: 'row', gap: space.snug }}>
        <CurrencyTile
          tone="coins"
          label={t('wallet.coins')}
          value={formatPoints(coins)}
          note={t('wallet.coinsNote')}
          accessibilityLabel={`${t('shop.price', { count: coins })}. ${t('wallet.coinsNote')}`}
          emblem
        >
          <TileButton label={t('wallet.openShop')} dark onPress={() => router.push('/shop')} />
        </CurrencyTile>
        <CurrencyTile
          tone="points"
          label={t('wallet.community')}
          value={formatPoints(points.season)}
          note={t('wallet.communityNote')}
          accessibilityLabel={`${t('wallet.seasonPoints', { count: points.season })} ${t('wallet.communityNote')}`}
          emblem
        >
          <TileButton label={t('wallet.seeRanks')} onPress={() => router.dismissTo('/ranks')} />
        </CurrencyTile>
      </View>

      <EarnList />
      <ActivityList rows={activity} />

      <Text style={[type.caption, { marginTop: 'auto', color: colors.muted, textAlign: 'center' }]}>
        {t('wallet.pointsRule', { cap: POINTS.dailyCap })}
        {today}
      </Text>
      {/* "Lately" names spots from court data. */}
      <OsmCredit />
    </Screen>
  );
}
