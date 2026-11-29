/**
 * Design "11 Scores do not match" (Disputed.dc.html). Param id = Game id.
 *
 * Two different entries cost nobody anything (activity coins stay, the win
 * bonus and the rank wait). Ways out: a decider (a one-set ranked rematch),
 * fixing your own score, or counting it as friendly. Left alone for 24 h it
 * becomes "played, no result" (games/results.ts); there is no auto-confirm.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';

import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { EntryCard, NotEqual } from '@/components/match-result-dispute/entry-card';
import { GameHeader } from '@/components/match-result-dispute/game-header';
import { NotFound } from '@/components/match-result-dispute/not-found';
import { OsmCredit } from '@/components/match-result-dispute/osm-credit';
import { Screen } from '@/components/screen';
import { goBack } from '@/components/screen-header';
import type { User } from '@/features/community/types';
import { enteredScores, type Sides } from '@/features/games/match-result';
import { ANSWER_WINDOW_MS, opponentOf, type Game, type GameStatus } from '@/features/games/results';
import { markFriendly, startDecider, useGame } from '@/features/games/store';
import { useT } from '@/features/i18n';
import { ME_ID, useMe } from '@/features/profile/store';
import { HOUR } from '@/features/time/week';
import { colors, space, type } from '@/theme/tokens';

export default function DisputeScreen() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { game, status } = useGame(id);
  if (!game || !status) {
    return (
      <NotFound
        tone="light"
        title={t('result.notFound')}
        text={t('result.notFoundDemo')}
        backLabel={t('common.back')}
        onBack={goBack}
      />
    );
  }
  return <DisputeBody game={game} status={status} />;
}

function DisputeBody({ game, status }: { game: Game; status: GameStatus }) {
  const t = useT();
  const them = opponentOf(game, ME_ID);
  const entered = enteredScores(game, ME_ID, them.id);
  // Pops back to the result screen when it is underneath, else opens it.
  const toResult = () => router.dismissTo({ pathname: '/result/[id]', params: { id: game.id } });
  const mismatch = (status.kind === 'disputed' || status.kind === 'decider') && entered;

  return (
    <Screen scroll>
      <GameHeader game={game} backLabel={t('dispute.backToResult')} onBack={toResult} />
      {mismatch ? (
        <>
          <Heading title={t('dispute.title')} text={t('dispute.text')} />
          <Entries them={them} entered={mismatch} />
          <Banner
            tone="good"
            title={t('dispute.nobodyLoses')}
            text={t('dispute.nobodyLosesText')}
          />
          {status.kind === 'decider' ? (
            <Button
              label={t('dispute.enterDecider')}
              size="lg"
              onPress={() => router.replace({ pathname: '/result/[id]', params: { id: status.deciderId } })}
              style={{ marginTop: 'auto' }}
            />
          ) : (
            <Choices game={game} onFix={toResult} />
          )}
        </>
      ) : (
        // Settled meanwhile (fixed, friendly, or 24 h passed): the result screen has the details.
        <>
          <Heading title={t('dispute.sorted')} text={t('dispute.sortedText')} />
          <Button label={t('dispute.seeResult')} size="lg" onPress={toResult} style={{ marginTop: 'auto' }} />
        </>
      )}
      <OsmCredit />
    </Screen>
  );
}

function Heading({ title, text }: { title: string; text: string }) {
  return (
    <View style={{ gap: space.tight }}>
      <Text accessibilityRole="header" style={[type.title, { color: colors.text }]}>
        {title}
      </Text>
      <Text style={[type.body, { color: colors.body }]}>{text}</Text>
    </View>
  );
}

function Entries({ them, entered }: { them: User; entered: { mine: Sides; theirs: Sides } }) {
  const t = useT();
  const me = useMe();
  // Each entry is from its player's own side, so "mine > theirs" means that player says they won.
  const myVerdict = entered.mine.mine > entered.mine.theirs ? t('dispute.youWon') : t('dispute.theyWon', { name: them.name });
  const theirVerdict = entered.theirs.mine > entered.theirs.theirs ? t('dispute.theyWon', { name: them.name }) : t('dispute.youWon');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.snug }}>
      <EntryCard user={me} who={t('common.you')} sides={entered.mine} verdict={myVerdict} tilt="left" />
      <NotEqual />
      <EntryCard user={them} who={them.name} sides={entered.theirs} verdict={theirVerdict} tilt="right" />
    </View>
  );
}

function Choices({ game, onFix }: { game: Game; onFix: () => void }) {
  const t = useT();
  const playDecider = () => {
    const started = startDecider(game.id);
    if (started.ok) router.replace({ pathname: '/result/[id]', params: { id: started.gameId } });
    // 'not-disputed': it was settled meanwhile and this screen now says so.
  };
  const countAsFriendly = () => {
    const marked = markFriendly(game.id);
    if (marked.ok) onFix();
    // 'closed': settled meanwhile and this screen now says so.
  };
  return (
    <View style={{ marginTop: 'auto', gap: space.snug }}>
      <Button label={t('dispute.decider')} subtitle={t('dispute.deciderSub')} size="lg" onPress={playDecider} />
      <Button label={t('dispute.fix')} variant="card" size="md" onPress={onFix} />
      <Button label={t('dispute.friendly')} variant="outline" size="md" onPress={countAsFriendly} />
      <Text style={[type.caption, { color: colors.muted, textAlign: 'center' }]}>
        {t('dispute.window', { count: ANSWER_WINDOW_MS / HOUR })}
      </Text>
    </View>
  );
}
