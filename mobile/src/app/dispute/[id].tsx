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
import { ME_ID, useMe } from '@/features/profile/store';
import { HOUR } from '@/features/time/week';
import { colors, space, type } from '@/theme/tokens';

export default function DisputeScreen() {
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
  return <DisputeBody game={game} status={status} />;
}

function DisputeBody({ game, status }: { game: Game; status: GameStatus }) {
  const them = opponentOf(game, ME_ID);
  const entered = enteredScores(game, ME_ID, them.id);
  // Pops back to the result screen when it is underneath, else opens it.
  const toResult = () => router.dismissTo({ pathname: '/result/[id]', params: { id: game.id } });
  const mismatch = (status.kind === 'disputed' || status.kind === 'decider') && entered;

  return (
    <Screen scroll>
      <GameHeader game={game} backLabel="Back to result" onBack={toResult} />
      {mismatch ? (
        <>
          <Heading title="Hmm, your scores don't match" text="It happens. Sort it out together at the table." />
          <Entries them={them} entered={mismatch} />
          <Banner
            tone="good"
            title="Nobody loses anything"
            text="You both keep your coins for showing up and for playing. Only the community points and the rank wait."
          />
          {status.kind === 'decider' ? (
            <Button
              label="Enter the decider result"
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
          <Heading title="This one is sorted" text="The result screen shows how it ended and the coins you earned." />
          <Button label="See the result" size="lg" onPress={toResult} style={{ marginTop: 'auto' }} />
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
  const me = useMe();
  // Each entry is from its player's own side, so "mine > theirs" means that player says they won.
  const myVerdict = entered.mine.mine > entered.mine.theirs ? 'You won' : `${them.name} won`;
  const theirVerdict = entered.theirs.mine > entered.theirs.theirs ? `${them.name} won` : 'You won';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.snug }}>
      <EntryCard user={me} who="You" sides={entered.mine} verdict={myVerdict} tilt="left" />
      <NotEqual />
      <EntryCard user={them} who={them.name} sides={entered.theirs} verdict={theirVerdict} tilt="right" />
    </View>
  );
}

function Choices({ game, onFix }: { game: Game; onFix: () => void }) {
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
      <Button label="Play a decider" subtitle="One more set settles it" size="lg" onPress={playDecider} />
      <Button label="I made a mistake, fix my score" variant="card" size="md" onPress={onFix} />
      <Button label="Count it as a friendly game" variant="outline" size="md" onPress={countAsFriendly} />
      <Text style={[type.caption, { color: colors.muted, textAlign: 'center' }]}>
        If nobody answers within {ANSWER_WINDOW_MS / HOUR} hours, it counts as played with no result.
      </Text>
    </View>
  );
}
