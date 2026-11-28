// Design "6 Leaderboard" (Leaderboard.dc.html): season standings for districts, spots and buddies.
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { CoinBadge } from '@/components/coin-badge';
import { OsmCredit } from '@/components/match-result-dispute/osm-credit';
import { Podium } from '@/components/ranks-profile/podium';
import { RankGap, RankRow } from '@/components/ranks-profile/rank-row';
import { RankTabs } from '@/components/ranks-profile/rank-tabs';
import { SeasonCard } from '@/components/ranks-profile/season-card';
import { useRankBoard } from '@/components/ranks-profile/use-ranks';
import { Screen } from '@/components/screen';
import { useTabBarInset } from '@/components/tab-bar';
import { useCoins } from '@/features/coins/hooks';
import type { BoardEntry, RankTab } from '@/features/coins/ranks-board';
import { isSignedIn } from '@/features/profile/profile';
import { useProfile } from '@/features/profile/store';
import { useHomeSpotId } from '@/features/profile/use-home-spot';
import { colors, space, type } from '@/theme/tokens';

/** How your own entry is spoken on each tab. */
const MINE_NOUN: Record<RankTab, string> = { districts: 'your district', spots: 'your home spot', buddies: 'you' };

const EMPTY: Record<RankTab, string> = {
  districts: 'No team has scored yet this season. Check in at a spot to put your district on the board.',
  spots: 'No spot has scored yet this season. Check in somewhere to start.',
  buddies: 'Nobody has scored yet this season. Check in at a spot to be the first.',
};

export default function RanksScreen() {
  const tabBarInset = useTabBarInset();
  const coins = useCoins();
  const [tab, setTab] = useState<RankTab>('districts');
  const board = useRankBoard(tab);
  const signedIn = isSignedIn(useProfile());
  const hasHomeSpot = useHomeSpotId() !== undefined;
  const mineNoun = MINE_NOUN[tab];
  const { mineBelow } = board;
  // Spots open their court (and its own "Regulars this month" board); districts and buddies have no page.
  const openSpot = tab === 'spots' ? (entry: BoardEntry) => router.push({ pathname: '/court/[id]', params: { id: entry.id } }) : undefined;

  return (
    <Screen scroll bottomInset={tabBarInset} contentStyle={{ gap: space.cozy }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
        <Text accessibilityRole="header" style={[type.title, { color: colors.text }]}>
          Ranks
        </Text>
        <CoinBadge amount={coins} />
      </View>

      <SeasonCard />
      <RankTabs value={tab} onChange={setTab} />

      {board.isEmpty ? (
        <Text style={[type.body, { color: colors.muted, textAlign: 'center', paddingVertical: space.xl }]}>{EMPTY[tab]}</Text>
      ) : (
        <>
          {/* Keyed by tab: each ranking's podium rises in fresh, the same on native and web. */}
          <Podium key={tab} podium={board.podium} mineNoun={mineNoun} onPressEntry={openSpot} />
          <View accessibilityRole="list" style={{ gap: space.sm }}>
            {board.rows.map((entry) => (
              <RankRow key={entry.id} entry={entry} mineNoun={mineNoun} onPress={openSpot ? () => openSpot(entry) : undefined} />
            ))}
            {mineBelow ? (
              <>
                <RankGap />
                <RankRow entry={mineBelow} mineNoun={mineNoun} onPress={openSpot ? () => openSpot(mineBelow) : undefined} />
              </>
            ) : null}
          </View>
        </>
      )}

      {board.onBoard ? null : (
        <Text style={[type.caption, { color: colors.muted, textAlign: 'center' }]}>{notOnBoardHint(tab, signedIn, hasHomeSpot)}</Text>
      )}
      {tab === 'spots' ? (
        <OsmCredit />
      ) : null}
    </Screen>
  );
}

/** Why you're not on this tab's board, and what gets you there. */
function notOnBoardHint(tab: RankTab, signedIn: boolean, hasHomeSpot: boolean): string {
  if (tab === 'districts' && !signedIn) return 'Sign in and pick your district to score for a team.';
  if (tab === 'districts') return 'Your district has no coins yet this season. Every check-in scores for your team.';
  if (tab === 'spots' && !hasHomeSpot) return 'Check in at a spot or join one to make it your home spot.';
  if (tab === 'spots') return 'Your home spot has no coins yet this season. Check in there to put it on the board.';
  return 'You have no coins yet this season. Check in at a spot to get on the board.';
}
