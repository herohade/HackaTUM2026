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
import { t, useT } from '@/features/i18n';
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
  const t = useT();
  const ledger = useMyLedger();
  const myGames = useMyGames();
  const coins = resultCoins(ledger, game, myGames).total;
  const spot = useSpotNamer()(game.courtId);
  // The spot's district, not your team: that's where Ranks counts these points.
  const district = useScoringDistrict(game.courtId);
  const team = district === undefined ? undefined : districtById(district).short;
  const scoreText = score ? `${score.mine} : ${score.theirs} · ${t('result.bothConfirmedLower')}` : t('result.bothConfirmed');

  return (
    <>
      <ScreenHeader title={t('result.niceGame', { name: them.name })} subtitle={scoreText} backLabel={t('common.close')} onBack={() => router.dismissTo('/')} />
      <View style={{ flexDirection: 'row', gap: space.snug }}>
        <PopIn from={0.8} overshoot={1} duration={450} style={{ flex: 1 }}>
          <CurrencyTile
            tone="coins"
            label={t('wallet.coins')}
            value={`+${coins}`}
            note={t('result.coinsNote')}
            accessibilityLabel={`${t('activity.plusCoins', { count: coins })}, ${t('result.coinsNote')}`}
          />
        </PopIn>
        <PopIn from={0.8} overshoot={1} duration={450} delay={120} style={{ flex: 1 }}>
          <CurrencyTile
            tone={mine.total > 0 ? 'points' : 'points-none'}
            label={t('result.communityPoints')}
            value={`+${mine.total}`}
            note={team ? t('result.forSpotTeam', { spot, team }) : t('result.forSpot', { spot })}
            accessibilityLabel={`${t('activity.plusPoints', { count: mine.total })}, ${team ? t('result.forSpotTeam', { spot, team }) : t('result.forSpot', { spot })}`}
          />
        </PopIn>
      </View>
      <WeekCard game={game} them={them} mine={mine} />
      <SomeoneNew game={game} them={them} />
      <View style={{ marginTop: 'auto', gap: space.snug }}>
        <Button label={t('result.findNewBuddy')} variant="orange" size="lg" onPress={() => findNewBuddy(game)} />
        {/*
          TODO(games): the design's "Play Lena again" sends a rematch request, which needs a games-store
          action (shared file). Until then the button says what it does: the spot's page, to plan a game there.
        */}
        <Button
          label={t('result.backTo', { spot })}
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
  const t = useT();
  const { games } = useWeekWith(them.id);
  const steps = weekSteps(games, game.id);
  return (
    <Card elevation="low" style={{ borderRadius: radius.xxl, gap: space.md }}>
      <View style={{ gap: space.xxs }}>
        <Text style={[type.label, { fontSize: 16, color: colors.text }]}>{t('result.youAndThisWeek', { name: them.name })}</Text>
        <Text style={[type.chip, { fontFamily: type.caption.fontFamily, color: colors.body }]}>{repeatIntro(mine)}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {steps.map((step) => (
          <Step key={step.key} step={step} />
        ))}
      </View>
      <Text style={[type.caption, { color: colors.muted }]}>
        {t('result.backMonday', { name: them.name })}
        {mine.capped > 0 ? ` ${t('result.dailyCap', { cap: POINTS.dailyCap })}` : ''}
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
  const t = useT();
  const newHere = useNewPeopleHere(game.courtId, them.id);
  return (
    <Card tone="primary" style={{ borderRadius: radius.xxl, gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.snug }}>
        <View style={{ flexShrink: 1, gap: space.xxs }}>
          <Text style={[type.section, { fontSize: 20, color: colors.inverse }]}>{t('result.someoneNew')}</Text>
          <Text style={[type.chip, { fontFamily: type.caption.fontFamily, color: colors.onNightMuted }]}>
            {t('result.someoneNewLine')}
          </Text>
        </View>
        <View
          accessibilityLabel={t('result.newBuddyBonus', { count: POINTS.newBuddy })}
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
  if (people.length === 0) return t('result.nobodyNew');
  if (people.length === 1) return t('result.oneNew', { name: people[0].name });
  if (people.length === 2) return t('result.twoNew', { a: people[0].name, b: people[1].name });
  return t('result.manyNew', { a: people[0].name, b: people[1].name, count: people.length - 2 });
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
