/**
 * Design "18 Ranks: local and beyond" (RanksScope.dc.html), replacing the old
 * coin leaderboard: community points by scope (your home spot's regulars, the
 * spots in your district, Munich's districts). Breadth, not wins: points come
 * from variety (README, "Fair play"). No coin badge here; "How points work"
 * opens the Wallet.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { AccountGate } from '@/components/auth/account-gate';
import { Button } from '@/components/button';
import { OsmCredit } from '@/components/match-result-dispute/osm-credit';
import { RankHead } from '@/components/ranks-profile/rank-head';
import { RankGap } from '@/components/ranks-profile/rank-row';
import { useMyDistrict, useRankScope } from '@/components/ranks-profile/rank-scope';
import { RankScopeRow } from '@/components/ranks-profile/rank-scope-row';
import { RankTabs } from '@/components/ranks-profile/rank-tabs';
import { Screen } from '@/components/screen';
import { useTabBarInset } from '@/components/tab-bar';
import { districtById } from '@/features/districts/districts';
import type { RankScope, ScopeRow, ScopeView } from '@/features/points/ranks-view';
import { colors, space, type } from '@/theme/tokens';

/** How your own row is spoken in each scope. */
const MINE_NOUN: Record<RankScope, string> = { spot: 'you', district: 'your home spot', city: 'your district' };

/** Your ranks need an account: guests go to Welcome, like Home. */
export default function RanksTab() {
  return (
    <AccountGate>
      <RanksScreen />
    </AccountGate>
  );
}

function RanksScreen() {
  const tabBarInset = useTabBarInset();
  const [scope, setScope] = useState<RankScope>('spot');
  const district = useMyDistrict();
  const result = useRankScope(scope);
  const tabs = [
    { id: 'spot', label: 'My spot' },
    { id: 'district', label: district === undefined ? 'District' : districtById(district).short },
    { id: 'city', label: 'Munich' },
  ] as const;

  return (
    <Screen scroll bottomInset={tabBarInset} contentStyle={{ gap: space.cozy }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
        <Text accessibilityRole="header" style={[type.titleLarge, { color: colors.text }]}>
          Ranks
        </Text>
        <Button
          label="How points work"
          variant="card"
          size="sm"
          depth={3}
          onPress={() => router.push('/wallet')}
          style={{ paddingHorizontal: space.cozy }}
        />
      </View>

      <RankTabs tabs={tabs} value={scope} onChange={setScope} accessibilityLabel="Ranking scope" />

      {result.kind === 'needs' ? (
        <Text style={[type.body, { color: colors.muted, textAlign: 'center', paddingVertical: space.xl }]}>{result.text}</Text>
      ) : (
        <>
          <RankHead head={result.view.head} />
          {result.view.rows.length === 0 ? (
            <Text style={[type.body, { color: colors.muted, textAlign: 'center', paddingVertical: space.lg }]}>{result.whenEmpty}</Text>
          ) : (
            <RankList view={result.view} scope={scope} />
          )}
          <Text style={[type.caption, { color: colors.muted, textAlign: 'center' }]}>{result.view.foot}</Text>
        </>
      )}
      {/* "My spot" names your home spot, the district scope its spots; only Munich's districts aren't court data. */}
      {scope !== 'city' ? <OsmCredit /> : null}
    </Screen>
  );
}

function RankList({ view, scope }: { view: ScopeView; scope: RankScope }) {
  const { rows, mineBelow } = view;
  const row = (r: ScopeRow) => (
    <RankScopeRow
      key={r.id}
      row={r}
      mineNoun={MINE_NOUN[scope]}
      people={scope === 'spot'}
      // Spots open their page; people and districts have none.
      onPress={scope === 'district' ? () => router.push({ pathname: '/court/[id]', params: { id: r.id } }) : undefined}
    />
  );
  return (
    <View accessibilityRole="list" style={{ gap: space.sm }}>
      {rows.map(row)}
      {mineBelow ? (
        <>
          <RankGap />
          {row(mineBelow)}
        </>
      ) : null}
    </View>
  );
}
