import { router } from 'expo-router';
import { useMemo } from 'react';
import { Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { OsmCredit } from '@/components/match-result-dispute/osm-credit';
import { PopIn } from '@/components/motion';
import { ScreenHeader } from '@/components/screen-header';
import { CurrencyTile } from '@/components/wallet/currency-tile';
import { useSpotNamer } from '@/components/wallet/use-wallet';
import { useMyLedger } from '@/features/coins/hooks';
import { useCommunity, useNow } from '@/features/community/store';
import type { User } from '@/features/community/types';
import { districtById } from '@/features/districts/districts';
import { resultCoins, type Sides } from '@/features/games/match-result';
import { pastOpponents, type Game } from '@/features/games/results';
import { findAnotherBuddy, useMyGames } from '@/features/games/store';
import { repeatIntro, weekSteps, type WeekStep } from '@/features/points/repeat';
import { POINTS, type PlayerPoints } from '@/features/points/rules';
import { useScoringDistrict, useWeekWith } from '@/features/points/store';
import { ME_ID } from '@/features/profile/store';
import { colors, radius, space, type } from '@/theme/tokens';

type Props = { game: Game; them: User; score: Sides | undefined; mine: PlayerPoints };

/**
 * Design "15 Result with a regular buddy" (ResultRepeat.dc.html): a confirmed
 * game with someone you already played this week. Coins as always; community
 * points follow the weekly rule, explained as a reason to meet someone new.
 */
export function ResultRepeat({ game, them, score, mine }: Props) {
  const ledger = useMyLedger();
  const myGames = useMyGames();
  const coins = resultCoins(ledger, game, myGames).total;
  const spot = useSpotNamer()(game.courtId);
  // The spot's district, not your team: that's where Ranks counts these points.
  const district = useScoringDistrict(game.courtId);
  const team = district === undefined ? undefined : districtById(district).short;
  const scoreText = score ? `${score.mine} : ${score.theirs} · both confirmed` : 'Both confirmed';

  return (
    <>
      <ScreenHeader title={`Nice game with ${them.name}!`} subtitle={scoreText} backLabel="Close" onBack={() => router.dismissTo('/')} />
      <View style={{ flexDirection: 'row', gap: space.snug }}>
        <PopIn from={0.8} overshoot={1} duration={450} style={{ flex: 1 }}>
          <CurrencyTile
            tone="coins"
            label="Coins"
            value={`+${coins}`}
            note="For you, to spend in the shop"
            accessibilityLabel={`Plus ${coins} coins, for you, to spend in the shop`}
          />
        </PopIn>
        <PopIn from={0.8} overshoot={1} duration={450} delay={120} style={{ flex: 1 }}>
          <CurrencyTile
            tone={mine.total > 0 ? 'points' : 'points-none'}
            label="Community points"
            value={`+${mine.total}`}
            note={team ? `For ${spot} and ${team}` : `For ${spot}`}
            accessibilityLabel={`Plus ${mine.total} community points, for ${spot}${team ? ` and ${team}` : ''}`}
          />
        </PopIn>
      </View>
      <WeekCard game={game} them={them} mine={mine} />
      <SomeoneNew game={game} them={them} />
      <View style={{ marginTop: 'auto', gap: space.snug }}>
        <Button label="Find a new buddy" variant="orange" size="lg" onPress={() => findNewBuddy(game)} />
        {/*
          TODO(games): the design's "Play Lena again" sends a rematch request, which needs a games-store
          action (shared file). Until then the button says what it does: the spot's page, to plan a game there.
        */}
        <Button
          label={`Back to ${spot}`}
          variant="outline"
          onPress={() => router.push({ pathname: '/court/[id]', params: { id: game.courtId } })}
        />
      </View>
      <OsmCredit />
    </>
  );
}

/** Pairs you again at this spot, preferring someone new (games/store.ts `findBuddy`). */
function findNewBuddy(game: Game) {
  const next = findAnotherBuddy(game.courtId, game.sport);
  if (next.kind === 'request') router.replace({ pathname: '/request/[id]', params: { id: next.requestId } });
  else if (next.kind === 'alone') router.replace({ pathname: '/nobody-here/[id]', params: { id: game.courtId } });
  else router.replace({ pathname: '/court/[id]', params: { id: game.courtId } });
}

function WeekCard({ game, them, mine }: { game: Game; them: User; mine: PlayerPoints }) {
  const { games } = useWeekWith(them.id);
  const steps = weekSteps(games, game.id);
  return (
    <Card elevation="low" style={{ borderRadius: radius.xxl, gap: space.md }}>
      <View style={{ gap: space.xxs }}>
        <Text style={[type.label, { fontSize: 16, color: colors.text }]}>You and {them.name} this week</Text>
        <Text style={[type.chip, { fontFamily: type.caption.fontFamily, color: colors.body }]}>{repeatIntro(mine)}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {steps.map((step) => (
          <Step key={step.key} step={step} />
        ))}
      </View>
      <Text style={[type.caption, { color: colors.muted }]}>
        Community points with {them.name} are back on Monday.
        {mine.capped > 0 ? ` You also reached today's ${POINTS.dailyCap} points; more tomorrow.` : ''}
      </Text>
    </Card>
  );
}

function Step({ step }: { step: WeekStep }) {
  const fg = step.now ? colors.primaryText : colors.tealDeep;
  return (
    <View
      accessible
      accessibilityLabel={`${step.label}: ${step.value}`}
      style={{
        flex: 1,
        borderRadius: radius.sm,
        borderCurve: 'continuous',
        backgroundColor: step.now ? colors.primarySoft : colors.mintSoft,
        borderWidth: step.now ? 2 : 0,
        borderColor: colors.primary,
        paddingVertical: step.now ? space.sm : space.snug,
        paddingHorizontal: space.sm,
        alignItems: 'center',
        gap: space.xxs,
      }}
    >
      <Text style={[type.tab, { color: fg, textAlign: 'center' }]}>{step.label}</Text>
      <Text style={[type.subhead, { fontSize: 18, color: fg, textAlign: 'center' }]}>{step.value}</Text>
    </View>
  );
}

/** "Fancy someone new?": the new-buddy bonus, and who's here you haven't played yet. */
function SomeoneNew({ game, them }: { game: Game; them: User }) {
  const newHere = useNewPeopleHere(game.courtId, them.id);
  return (
    <Card tone="primary" style={{ borderRadius: radius.xxl, gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.snug }}>
        <View style={{ flexShrink: 1, gap: space.xxs }}>
          <Text style={[type.section, { fontSize: 20, color: colors.inverse }]}>Fancy someone new?</Text>
          <Text style={[type.chip, { fontFamily: type.caption.fontFamily, color: colors.onNightMuted }]}>
            A first game with a new buddy is worth the most.
          </Text>
        </View>
        <View
          accessibilityLabel={`New buddy bonus: ${POINTS.newBuddy} community points`}
          style={{
            height: 40,
            paddingHorizontal: space.md,
            borderRadius: radius.sm,
            backgroundColor: colors.mint,
            justifyContent: 'center',
          }}
        >
          <Text style={[type.subhead, { fontSize: 18, color: colors.onTeal }]}>+{POINTS.newBuddy}</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.snug }}>
        {newHere.length > 0 ? (
          <View style={{ flexDirection: 'row' }}>
            {newHere.slice(0, 3).map((u, i) => (
              <View key={u.id} style={{ marginLeft: i === 0 ? 0 : -18, borderRadius: 20, borderWidth: 3, borderColor: colors.primary }}>
                <Avatar name={u.name} id={u.id} size={34} />
              </View>
            ))}
          </View>
        ) : null}
        <Text style={[type.chip, { flexShrink: 1, color: colors.inverse }]}>{newHereText(newHere)}</Text>
      </View>
    </Card>
  );
}

function newHereText(people: User[]): string {
  if (people.length === 0) return 'Nobody new is here right now. Find a buddy and we look for someone you haven’t played.';
  if (people.length === 1) return `${people[0].name} is here and you haven’t played yet`;
  if (people.length === 2) return `${people[0].name} and ${people[1].name} are here and new to you`;
  return `${people[0].name}, ${people[1].name} and ${people.length - 2} more are here and new to you`;
}

/** Checked in at this spot now, visible, and never played with you. */
function useNewPeopleHere(courtId: string, exceptId: string): User[] {
  const { checkIns } = useCommunity();
  const games = useMyGames();
  const now = useNow();
  return useMemo(() => {
    const played = pastOpponents(games, ME_ID);
    const seen = new Set<string>();
    const out: User[] = [];
    for (const c of checkIns) {
      const u = c.user;
      if (c.courtId !== courtId || c.until <= now || c.hidden || u.id === ME_ID || u.id === exceptId) continue;
      if (played.has(u.id) || seen.has(u.id)) continue;
      seen.add(u.id);
      out.push(u);
    }
    return out;
  }, [checkIns, games, now, courtId, exceptId]);
}
