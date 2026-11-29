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
import { POINTS } from '@/features/points/rules';
import { useMyCommunityPoints } from '@/features/points/store';
import { colors, space, type } from '@/theme/tokens';

export default function WalletScreen() {
  const coins = useCoins();
  const points = useMyCommunityPoints();
  const activity = useWalletActivity();
  const today = points.today > 0 ? ` You have ${points.today} today.` : '';

  return (
    <Screen scroll contentStyle={{ gap: space.cozy }}>
      <Stack.Screen options={{ title: 'Your score' }} />
      <ScreenHeader title="Your score" backLabel="Back" />

      <View style={{ flexDirection: 'row', gap: space.snug }}>
        <CurrencyTile
          tone="coins"
          label="Coins"
          value={formatPoints(coins)}
          note="Yours. Spend them on looks."
          accessibilityLabel={`${formatPoints(coins)} coins. Yours. Spend them on looks.`}
          emblem
        >
          <TileButton label="Open the shop" dark onPress={() => router.push('/shop')} />
        </CurrencyTile>
        <CurrencyTile
          tone="points"
          label="Community"
          value={formatPoints(points.season)}
          note="Shared. They lift your spot and district."
          accessibilityLabel={`${formatPoints(points.season)} community points this season. Shared. They lift your spot and district.`}
          emblem
        >
          <TileButton label="See the ranks" onPress={() => router.dismissTo('/ranks')} />
        </CurrencyTile>
      </View>

      <EarnList />
      <ActivityList rows={activity} />

      <Text style={[type.caption, { marginTop: 'auto', color: colors.muted, textAlign: 'center' }]}>
        Community points can&apos;t be bought or spent. Up to {POINTS.dailyCap} a day.{today}
      </Text>
      {/* "Lately" names spots from court data. */}
      <OsmCredit />
    </Screen>
  );
}
