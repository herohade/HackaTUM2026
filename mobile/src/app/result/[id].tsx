/**
 * Design "14 Result" (Result.dc.html). Param id = Game id.
 *
 * Enter the sets → "Confirm result" → wait for the other player's phone to
 * confirm → the Coins and Spot points tiles. Two different scores open
 * "Scores do not match" (/dispute/[id]); coming back here from it lets you fix
 * your score. Friendly games need no confirmation.
 *
 * A confirmed game with someone you already played this week shows design
 * "15 Result with a regular buddy" (ResultRepeat.dc.html) instead.
 */
import { router, Stack, useFocusEffect, useLocalSearchParams, usePathname } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, Text, View } from 'react-native';

import { buzzNotice } from '@/components/buzz';
import { ConfirmCard, FriendlyNote } from '@/components/match-result-dispute/confirm-card';
import { GameHeader } from '@/components/match-result-dispute/game-header';
import { GameMissing } from '@/components/match-result-dispute/game-missing';
import { NotFound } from '@/components/match-result-dispute/not-found';
import { OsmCredit } from '@/components/match-result-dispute/osm-credit';
import { EnterActions, FriendlyOnlyActions, ReplacedNote, ResultDone } from '@/components/match-result-dispute/result-actions';
import { ScoreCard, type Side } from '@/components/match-result-dispute/score-card';
import { Blink } from '@/components/motion';
import { Screen } from '@/components/screen';
import { goBack, ScreenHeader } from '@/components/screen-header';
import { useGamePresence } from '@/components/use-game-presence';
import { ResultRepeat } from '@/components/wallet/result-repeat';
import { useMyLedger } from '@/features/coins/hooks';
import { isDemo, refreshTable } from '@/features/community/store';
import { districtById } from '@/features/districts/districts';
import {
  confirmStates,
  disputeKey,
  earnedNewBuddy,
  isNewDispute,
  resultBackTarget,
  resultCoins,
  resultView,
  shownScore,
  spotPoints,
  type DoneOutcome,
  type ResultView,
  type Sides,
} from '@/features/games/match-result';
import { finishedScoreHint, maxScore, scoreFormat, stepScore } from '@/features/games/format';
import type { MissingGame } from '@/features/games/game-on';
import { isCompleteScore, opponentOf, scoreFrom, type Game, type GameStatus } from '@/features/games/results';
import { demoOpponentDisputes, markFriendly, submitScore, useMyGames } from '@/features/games/store';
import { type Key, t, useT } from '@/features/i18n';
import { isRepeatThisWeek } from '@/features/points/repeat';
import type { GamePoints, PlayerPoints } from '@/features/points/rules';
import { useGamePoints, useScoringDistrict } from '@/features/points/store';
import { ME_ID, useMe, useSettings } from '@/features/profile/store';
import { colors, space, type } from '@/theme/tokens';

export default function ResultScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Game on's presence rules: before anyone scored the other player can still cancel, and
  // that must read "{name} cancelled the game" with a buzz, as it does on Game on.
  const { presence } = useGamePresence(id);
  if (presence.kind === 'here') {
    // Keyed by game, so a decider opened from here starts with fresh steppers.
    return <ResultBody key={presence.game.id} game={presence.game} status={presence.status} />;
  }
  return <ResultMissing missing={presence.missing} />;
}

function ResultMissing({ missing }: { missing: MissingGame }) {
  const t = useT();
  // After a cold start the games arrive a moment after the screen opens.
  if (missing.kind === 'joining') return <ResultLoading />;
  // Home, not back: back would land on Buddy found for a game that no longer exists.
  if (missing.kind === 'cancelled-by-them') {
    return (
      <>
        <NoSwipeBack />
        <GameMissing missing={missing} onHome={toHome} onBack={toHome} />
      </>
    );
  }
  return (
    <NotFound
      tone="light"
      title={t('result.notFound')}
      text={isDemo() ? t('result.notFoundDemo') : t('result.notFoundServer')}
      backLabel={t('common.back')}
      onBack={goBack}
    />
  );
}

const toHome = () => router.dismissTo('/');

const BACK_LABEL = { game: 'resume.backToGame', home: 'nav.backHome' } as const satisfies Record<string, Key>;

function ResultBody({ game, status }: { game: Game; status: GameStatus }) {
  const t = useT();
  const me = useMe();
  const settings = useSettings();
  const them = opponentOf(game, ME_ID);
  const view = resultView(status, ME_ID);
  const [draft, setDraft] = useState<Sides>(() => shownScore(game, status, ME_ID) ?? { mine: 0, theirs: 0 });
  const { record, mine } = useGamePoints(game.id);
  const backTarget = resultBackTarget(status);
  const onBack = useBackFromResult(backTarget, game.id);
  const openDispute = useOpenDispute(game.id);
  useOpenDisputeOnMismatch(status, openDispute);
  useRefreshWhileWaiting(view.kind === 'waiting');
  useNoticeWhenSettled(view, them.name);

  const friendlyOnly = settings.friendlyOnly && view.kind === 'enter';
  const editing = (view.kind === 'enter' || view.kind === 'fix') && !friendlyOnly;
  const format = scoreFormat(game.sport, game.bestOf);
  const step = (side: Side, by: 1 | -1) => setDraft((d) => ({ ...d, [side]: stepScore(d[side], by, format) }));
  const showFriendlyNote = friendlyOnly || (view.kind === 'done' && view.outcome === 'friendly');

  // Design "15": a confirmed game with someone you already played this week explains the weekly rule.
  if (view.kind === 'done' && view.outcome === 'confirmed' && isRepeatThisWeek(mine)) {
    return (
      <Screen scroll contentStyle={{ gap: space.cozy }}>
        <NoSwipeBack />
        <ResultRepeat game={game} them={them} score={shownScore(game, status, ME_ID)} mine={mine} />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <NoSwipeBack />
      <GameHeader game={game} title={t('result.howDidItGo')} backLabel={t(BACK_LABEL[backTarget])} onBack={onBack} />
      <ScoreCard
        me={me}
        them={them}
        score={editing ? draft : shownScore(game, status, ME_ID)}
        steppers={editing ? { onStep: step, max: maxScore(format) } : undefined}
        format={format}
      />
      {showFriendlyNote ? (
        <FriendlyNote />
      ) : (
        <ConfirmCard
          theirName={them.name}
          states={confirmStates(game, status, ME_ID)}
          // The dispute screen only has something to show once both entries are in and differ;
          // before that it says "This one is sorted". So the link deviates from the plan (show it
          // while waiting) until the user decides or the dispute screen handles 'awaiting'.
          onScoresDiffer={status.kind === 'disputed' ? openDispute : undefined}
        />
      )}
      {friendlyOnly ? <FriendlyOnlyActions onDone={() => warnIfUnexpected(markFriendly(game.id))} /> : null}
      {editing ? <Entering game={game} view={view} draft={draft} onOtherOptions={openDispute} /> : null}
      {view.kind === 'done' ? <Done game={game} outcome={view.outcome} record={record} mine={mine} theirName={them.name} /> : null}
      {view.kind === 'replaced' ? (
        <ReplacedNote onOpenDecider={() => router.replace({ pathname: '/result/[id]', params: { id: view.deciderId } })} />
      ) : null}
      <OsmCredit />
    </Screen>
  );
}

type EnteringProps = { game: Game; view: ResultView; draft: Sides; onOtherOptions: () => void };

function Entering({ game, view, draft, onOtherOptions }: EnteringProps) {
  const score = scoreFrom(game, ME_ID, draft.mine, draft.theirs);
  const submit = () => warnIfUnexpected(submitScore(game.id, score));
  // TODO(backend): demo only, the other player's phone sends their entry.
  const devDispute = () => {
    submit();
    demoOpponentDisputes(game.id);
  };
  return (
    <EnterActions
      view={view.kind === 'fix' ? 'fix' : 'enter'}
      confirmHint={finishedScoreHint(scoreFormat(game.sport, game.bestOf))}
      canConfirm={isCompleteScore(score, game)}
      onConfirm={submit}
      onFriendly={() => warnIfUnexpected(markFriendly(game.id))}
      onOtherOptions={onOtherOptions}
      // Only the demo can make the other player disagree; with the server their phone answers.
      onDevDispute={__DEV__ && isDemo() && view.kind === 'enter' ? devDispute : undefined}
    />
  );
}

type DoneProps = { game: Game; outcome: DoneOutcome; record?: GamePoints; mine?: PlayerPoints; theirName: string };

function Done({ game, outcome, record, mine, theirName }: DoneProps) {
  // The spot's district, not your team: that's where Ranks counts these points.
  const district = useScoringDistrict(game.courtId);
  const ledger = useMyLedger();
  const myGames = useMyGames();
  const { lines, total } = resultCoins(ledger, game, myGames);
  return (
    <ResultDone
      coins={total}
      points={spotPoints(outcome, record, mine)}
      newBuddy={earnedNewBuddy(lines) ? theirName : undefined}
      district={district === undefined ? undefined : districtById(district).short}
      onDone={() => router.dismissTo('/')}
      onSeeRanks={() => router.dismissTo('/ranks')}
    />
  );
}

/** Games load after a cold start; until then this beats "We can't find this game". */
function ResultLoading() {
  const t = useT();
  return (
    <Screen>
      <ScreenHeader backLabel={t('common.back')} onBack={goBack} />
      <View accessibilityLiveRegion="polite" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md }}>
        <View aria-hidden style={{ flexDirection: 'row', gap: space.sm }}>
          {LOADING_DOT_DELAYS.map((delay) => (
            <Blink key={delay} delay={delay} duration={1000}>
              <View style={{ width: LOADING_DOT, height: LOADING_DOT, borderRadius: LOADING_DOT / 2, backgroundColor: colors.primary }} />
            </Blink>
          ))}
        </View>
        <Text style={[type.label, { color: colors.muted }]}>{t('result.loading')}</Text>
      </View>
    </Screen>
  );
}

const LOADING_DOT = 10;
const LOADING_DOT_DELAYS = [0, 200, 400] as const;

/**
 * iOS's edge swipe is a plain pop that skips resultBackTarget: after Game on
 * replaced itself with Result it lands on Buddy found, whose "Start the game"
 * bounces straight back here. The header's back button stays.
 */
function NoSwipeBack() {
  return <Stack.Screen options={{ gestureEnabled: false }} />;
}

/**
 * The header's back button and Android's back gesture: back to Game on while
 * nobody has scored, else home (see resultBackTarget).
 */
function useBackFromResult(target: 'game' | 'home', gameId: string): () => void {
  const onBack = useCallback(() => {
    if (target === 'game') router.replace({ pathname: '/game/[id]', params: { id: gameId } });
    else router.dismissTo('/');
  }, [target, gameId]);
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        onBack();
        return true;
      });
      return () => sub.remove();
    }, [onBack]),
  );
  return onBack;
}

/**
 * Opens "Scores do not match", unless it is already open: the automatic open
 * on a new mismatch and the "Scores differ?" link can fire close together.
 */
function useOpenDispute(gameId: string): () => void {
  const onDispute = usePathname().startsWith('/dispute/');
  return useCallback(() => {
    if (!onDispute) router.push({ pathname: '/dispute/[id]', params: { id: gameId } });
  }, [gameId, onDispute]);
}

/**
 * Opens "Scores do not match" when a new mismatch comes in while this screen
 * is open: the other player's different entry, or your fix that still differs.
 * A mismatch that was already there when the screen opened doesn't reopen it,
 * so "Back to result" and "fix my score" land here and stay.
 */
function useOpenDisputeOnMismatch(status: GameStatus, openDispute: () => void) {
  const key = disputeKey(status);
  const seen = useRef(key);
  useEffect(() => {
    if (isNewDispute(seen.current, key)) openDispute();
    seen.current = key;
  }, [key, openDispute]);
}

const WAITING_POLL_MS = 3000;

/** While you wait for their confirmation, ask the server too: a missed realtime update must not leave you waiting. */
function useRefreshWhileWaiting(waiting: boolean) {
  useEffect(() => {
    if (!waiting) return;
    const poll = setInterval(() => refreshTable('games'), WAITING_POLL_MS);
    return () => clearInterval(poll);
  }, [waiting]);
}

/** A buzz and an announcement when the other phone settles the result while you watch. */
function useNoticeWhenSettled(view: ResultView, theirName: string) {
  const previous = useRef(view.kind);
  const outcome = view.kind === 'done' ? view.outcome : undefined;
  useEffect(() => {
    const was = previous.current;
    previous.current = view.kind;
    if (was !== 'waiting' || !outcome) return;
    buzzNotice();
    AccessibilityInfo.announceForAccessibility(settledText(outcome, theirName));
  }, [view.kind, outcome, theirName]);
}

function settledText(outcome: DoneOutcome, theirName: string): string {
  switch (outcome) {
    case 'confirmed':
      return t('result.settledConfirmed', { name: theirName });
    case 'friendly':
      return t('result.settledFriendly', { name: theirName });
    case 'no-result':
      return t('result.settledNoResult');
  }
}

/**
 * 'closed' and 'not-found' mean the game changed meanwhile (answered elsewhere,
 * replaced by a decider); this screen re-renders into that state, so there is
 * nothing to undo. 'invalid-score' can't happen: confirm waits for a finished
 * score. Loud in development, silent for players.
 */
function warnIfUnexpected(result: { ok: true } | { ok: false; reason: string }) {
  if (!result.ok && __DEV__) console.warn(`Result not saved: ${result.reason}`);
}
