import { Text, View } from 'react-native';

import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { CoinsEarned } from '@/components/match-result-dispute/coins-earned';
import { PopIn } from '@/components/motion';
import type { CoinLine } from '@/features/games/match-result';
import { colors, space, type } from '@/theme/tokens';

const ENTER_TEXT = 'A result only counts when you both confirm it at the table. If you disagree, nobody loses points.';
const FIX_TEXT = "Your scores don't match. Fix yours if you made a mistake, or keep it and sort it out together.";

type EnterProps = {
  view: 'enter' | 'fix';
  /** First to `setsToWin` sets; the confirm button waits for a finished score. */
  setsToWin: number;
  canConfirm: boolean;
  onConfirm: () => void;
  onFriendly: () => void;
  /** "fix" only: back to the dispute screen's other options. */
  onOtherOptions: () => void;
  /** __DEV__ only: confirm and have the demo opponent enter the opposite score. */
  onDevDispute?: () => void;
};

/** "Confirm result" and "It was just a friendly game". */
export function EnterActions({ view, setsToWin, canConfirm, onConfirm, onFriendly, onOtherOptions, onDevDispute }: EnterProps) {
  return (
    <View style={{ marginTop: 'auto', gap: space.md }}>
      <Text style={[type.chip, { fontFamily: type.caption.fontFamily, color: colors.muted, textAlign: 'center' }]}>
        {view === 'fix' ? FIX_TEXT : ENTER_TEXT}
      </Text>
      <Button
        label="Confirm result"
        size="lg"
        disabled={!canConfirm}
        accessibilityHint={canConfirm ? undefined : `Set the score first. The first to ${setsToWin} sets wins.`}
        onPress={onConfirm}
      />
      <Button label="It was just a friendly game" variant="outline" size="md" onPress={onFriendly} />
      {view === 'fix' ? <Button label="Other ways to sort it out" variant="ghost" size="sm" onPress={onOtherOptions} /> : null}
      {onDevDispute ? (
        <Button label="Dev: confirm, then the other player disagrees" variant="ghost" size="sm" disabled={!canConfirm} onPress={onDevDispute} />
      ) : null}
    </View>
  );
}

/** Settings → "Friendly games only": no score to enter. */
export function FriendlyOnlyActions({ onDone }: { onDone: () => void }) {
  return (
    <View style={{ marginTop: 'auto', gap: space.md }}>
      <Text style={[type.chip, { fontFamily: type.caption.fontFamily, color: colors.muted, textAlign: 'center' }]}>
        You play friendly games only, so there is no score to confirm. You can change this in your profile.
      </Text>
      <Button label="We're done playing" size="lg" onPress={onDone} />
    </View>
  );
}

/** You confirmed; the other player hasn't answered yet. */
export function WaitingNote({ theirName, answerHours }: { theirName: string; answerHours: number }) {
  return (
    <Text style={[type.caption, { marginTop: 'auto', color: colors.muted, textAlign: 'center' }]}>
      If {theirName} doesn&apos;t answer within {answerHours} hours, it counts as played with no result.
    </Text>
  );
}

type DoneProps = {
  outcome: 'confirmed' | 'friendly' | 'no-result';
  lines: CoinLine[];
  total: number;
  /** Your team's short name; missing when you have none. */
  district?: string;
  /**
   * Your community points from this game (features/points useGamePoints).
   * Districts rank by these, not by coins, so the team strip shows them and
   * hides when there are none.
   */
  communityPoints?: number;
  onSeeRanks: () => void;
};

/** "You earned", what it did for your team, and "See the ranks". */
export function ResultDone({ outcome, lines, total, district, communityPoints = 0, onSeeRanks }: DoneProps) {
  return (
    <PopIn from={0.7} overshoot={1.06} style={{ marginTop: 'auto', gap: space.cozy }}>
      {outcome === 'no-result' ? (
        <Banner
          tone="primary"
          title="Played, no result"
          text="Nobody's rank moves. You both keep your coins for showing up and for playing."
        />
      ) : null}
      <CoinsEarned lines={lines} total={total} />
      {district && communityPoints > 0 ? (
        <Banner
          tone="good"
          text={`${district} scores`}
          trailing={<Text style={[type.chip, { color: colors.good }]}>+{communityPoints} community points</Text>}
        />
      ) : null}
      <Button label="See the ranks" variant="orange" size="lg" onPress={onSeeRanks} />
    </PopIn>
  );
}

/** This game went to a decider; its result lives there. */
export function ReplacedNote({ onOpenDecider }: { onOpenDecider: () => void }) {
  return (
    <View style={{ marginTop: 'auto', gap: space.md }}>
      <Banner tone="primary" title="Settled by a decider" text="Your scores didn't match, so you played one more set." />
      <Button label="See the decider" size="lg" onPress={onOpenDecider} />
    </View>
  );
}
