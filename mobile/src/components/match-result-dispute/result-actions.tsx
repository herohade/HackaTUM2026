import type { ComponentProps } from 'react';
import { Text, View } from 'react-native';

import { Banner } from '@/components/banner';
import { Button } from '@/components/button';
import { ResultRewards } from '@/components/match-result-dispute/result-rewards';
import { PopIn } from '@/components/motion';
import { colors, space, type } from '@/theme/tokens';

const FIX_TEXT = "Your scores don't match. Fix yours if you made a mistake, or keep it and sort it out together.";
/** Design "14 Result": the friendly button is a slimmer outline than the md button. A minHeight: a plain height loses to the one Button sets per size. */
const FRIENDLY_HEIGHT = 48;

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

/** "Confirm result" and "Just a friendly game". */
export function EnterActions({ view, setsToWin, canConfirm, onConfirm, onFriendly, onOtherOptions, onDevDispute }: EnterProps) {
  return (
    <View style={{ marginTop: 'auto', gap: space.md }}>
      {view === 'fix' ? (
        <Text style={[type.chip, { fontFamily: type.caption.fontFamily, color: colors.muted, textAlign: 'center' }]}>{FIX_TEXT}</Text>
      ) : null}
      <Button
        label="Confirm result"
        size="lg"
        disabled={!canConfirm}
        accessibilityHint={canConfirm ? undefined : `Set the score first. The first to ${setsToWin} sets wins.`}
        onPress={onConfirm}
      />
      <Button label="Just a friendly game" variant="outline" size="md" style={{ minHeight: FRIENDLY_HEIGHT }} onPress={onFriendly} />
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

/** The finished result: the reward tiles pop in (design cpPop). */
export function ResultDone(props: ComponentProps<typeof ResultRewards>) {
  return (
    <PopIn from={0.7} overshoot={1.06} style={{ marginTop: 'auto' }}>
      <ResultRewards {...props} />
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
