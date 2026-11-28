/**
 * Design "5 Result and coins" (Result.dc.html). Param id = Game id.
 *
 * Enter the sets → "Confirm result" → wait for the other player's
 * confirmation (TODO(backend): simulated by the games store) → coins. Two
 * different scores open "Scores do not match" (/dispute/[id]); coming back
 * here from it lets you fix your score. Friendly games need no confirmation.
 *
 * A confirmed game with someone you already played this week shows design
 * "15 Result with a regular buddy" (ResultRepeat.dc.html) instead.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { ConfirmCard, FriendlyNote } from '@/components/match-result-dispute/confirm-card';
import { GameHeader } from '@/components/match-result-dispute/game-header';
import { NotFound } from '@/components/match-result-dispute/not-found';
import { OsmCredit } from '@/components/match-result-dispute/osm-credit';
import {
  EnterActions,
  FriendlyOnlyActions,
  ReplacedNote,
  ResultDone,
  WaitingNote,
} from '@/components/match-result-dispute/result-actions';
import { ScoreCard, type Side } from '@/components/match-result-dispute/score-card';
import { Screen } from '@/components/screen';
import { goBack } from '@/components/screen-header';
import { ResultRepeat } from '@/components/wallet/result-repeat';
import { useMyLedger } from '@/features/coins/hooks';
import { isDemo } from '@/features/community/store';
import { districtById } from '@/features/districts/districts';
import {
  confirmStates,
  disputeKey,
  isNewDispute,
  resultCoins,
  resultView,
  shownScore,
  type ResultView,
  type Sides,
} from '@/features/games/match-result';
import { finishedScoreHint, maxScore, scoreFormat, stepScore } from '@/features/games/format';
import { ANSWER_WINDOW_MS, isCompleteScore, opponentOf, scoreFrom, type Game, type GameStatus } from '@/features/games/results';
import { demoOpponentDisputes, markFriendly, submitScore, useGame, useMyGames } from '@/features/games/store';
import { isRepeatThisWeek } from '@/features/points/repeat';
import type { PlayerPoints } from '@/features/points/rules';
import { useGamePoints, useScoringDistrict } from '@/features/points/store';
import { ME_ID, useMe, useSettings } from '@/features/profile/store';
import { HOUR } from '@/features/time/week';
import { space } from '@/theme/tokens';

export default function ResultScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { game, status } = useGame(id);
  if (!game || !status) {
    return (
      <NotFound
        tone="light"
        title="We can't find this game"
        text="It may be from before the app restarted. Your coins are safe."
        backLabel="Back"
        onBack={goBack}
      />
    );
  }
  // Keyed by game, so a decider opened from here starts with fresh steppers.
  return <ResultBody key={game.id} game={game} status={status} />;
}

function ResultBody({ game, status }: { game: Game; status: GameStatus }) {
  const me = useMe();
  const settings = useSettings();
  const them = opponentOf(game, ME_ID);
  const view = resultView(status, ME_ID);
  const [draft, setDraft] = useState<Sides>(() => shownScore(game, status, ME_ID) ?? { mine: 0, theirs: 0 });
  useOpenDisputeOnMismatch(game.id, status);

  const friendlyOnly = settings.friendlyOnly && view.kind === 'enter';
  const editing = (view.kind === 'enter' || view.kind === 'fix') && !friendlyOnly;
  const format = scoreFormat(game.sport, game.bestOf);
  const step = (side: Side, by: 1 | -1) => setDraft((d) => ({ ...d, [side]: stepScore(d[side], by, format) }));
  const showFriendlyNote = friendlyOnly || (view.kind === 'done' && view.outcome === 'friendly');
  const { mine } = useGamePoints(game.id);

  // Design "15": a confirmed game with someone you already played this week explains the weekly rule.
  if (view.kind === 'done' && view.outcome === 'confirmed' && isRepeatThisWeek(mine)) {
    return (
      <Screen scroll contentStyle={{ gap: space.cozy }}>
        <ResultRepeat game={game} them={them} score={shownScore(game, status, ME_ID)} mine={mine} />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <GameHeader game={game} title="How did it go?" backLabel="Back" />
      <ScoreCard
        me={me}
        them={them}
        score={editing ? draft : shownScore(game, status, ME_ID)}
        steppers={editing ? { onStep: step, max: maxScore(format) } : undefined}
        format={format}
      />
      {showFriendlyNote ? <FriendlyNote /> : <ConfirmCard theirName={them.name} states={confirmStates(game, status, ME_ID)} />}
      {friendlyOnly ? <FriendlyOnlyActions onDone={() => warnIfUnexpected(markFriendly(game.id))} /> : null}
      {editing ? <Entering game={game} view={view} draft={draft} /> : null}
      {view.kind === 'waiting' ? <WaitingNote theirName={them.name} answerHours={ANSWER_WINDOW_MS / HOUR} /> : null}
      {view.kind === 'done' ? <Done game={game} outcome={view.outcome} mine={mine} /> : null}
      {view.kind === 'replaced' ? (
        <ReplacedNote onOpenDecider={() => router.replace({ pathname: '/result/[id]', params: { id: view.deciderId } })} />
      ) : null}
      <OsmCredit />
    </Screen>
  );
}

function Entering({ game, view, draft }: { game: Game; view: ResultView; draft: Sides }) {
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
      onOtherOptions={() => router.push({ pathname: '/dispute/[id]', params: { id: game.id } })}
      // Only the demo can make the other player disagree; with the server their phone answers.
      onDevDispute={__DEV__ && isDemo() && view.kind === 'enter' ? devDispute : undefined}
    />
  );
}

type DoneOutcome = 'confirmed' | 'friendly' | 'no-result';

function Done({ game, outcome, mine }: { game: Game; outcome: DoneOutcome; mine: PlayerPoints | undefined }) {
  // The spot's district, not your team: that's where Ranks counts these points.
  const district = useScoringDistrict(game.courtId);
  const ledger = useMyLedger();
  const myGames = useMyGames();
  const { lines, total } = resultCoins(ledger, game, myGames);
  return (
    <ResultDone
      outcome={outcome}
      lines={lines}
      total={total}
      district={district === undefined ? undefined : districtById(district).short}
      communityPoints={communityPointsOf(outcome, mine)}
      onSeeRanks={() => router.dismissTo('/ranks')}
    />
  );
}

/**
 * Only a confirmed game earns community points (README "Fair play"); friendly
 * and no-result games earn coins alone, so they get no team strip. `mine` is
 * undefined when a confirmed game didn't count (no verified check-in).
 */
function communityPointsOf(outcome: DoneOutcome, mine: PlayerPoints | undefined): number {
  return outcome === 'confirmed' ? (mine?.total ?? 0) : 0;
}

/**
 * Opens "Scores do not match" when a new mismatch comes in while this screen
 * is open: the other player's different entry, or your fix that still differs.
 * A mismatch that was already there when the screen opened doesn't reopen it,
 * so "Back to result" and "fix my score" land here and stay.
 */
function useOpenDisputeOnMismatch(gameId: string, status: GameStatus) {
  const key = disputeKey(status);
  const seen = useRef(key);
  useEffect(() => {
    if (isNewDispute(seen.current, key)) router.push({ pathname: '/dispute/[id]', params: { id: gameId } });
    seen.current = key;
  }, [gameId, key]);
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
