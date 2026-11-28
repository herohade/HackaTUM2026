import { Text, View } from 'react-native';

import { Card } from '@/components/card';
import { Blink } from '@/components/motion';
import type { ConfirmState } from '@/features/games/match-result';
import { chunky, colors, space, type } from '@/theme/tokens';

const STATE_LOOK: Record<ConfirmState, { text: string; color: string }> = {
  'not-yet': { text: 'Not yet', color: colors.muted },
  confirmed: { text: 'Confirmed', color: colors.good },
  confirming: { text: 'Confirming on their phone', color: colors.amber },
  different: { text: "Doesn't match", color: colors.amber },
  'no-answer': { text: 'No answer', color: colors.muted },
};

const DOT = 8;

type Props = { theirName: string; states: { mine: ConfirmState; theirs: ConfirmState } };

/** "Both players confirm": where each side's confirmation stands. */
export function ConfirmCard({ theirName, states }: Props) {
  return (
    <Card style={{ boxShadow: chunky(4, colors.line), paddingVertical: space.cozy, gap: space.snug }}>
      <Text accessibilityRole="header" style={[type.eyebrow, { color: colors.muted }]}>
        Both players confirm
      </Text>
      <Row name="You" state={states.mine} />
      <Row name={theirName} state={states.theirs} />
    </Card>
  );
}

function Row({ name, state }: { name: string; state: ConfirmState }) {
  const look = STATE_LOOK[state];
  return (
    <View
      accessible
      accessibilityLabel={`${name}: ${look.text}`}
      accessibilityLiveRegion="polite"
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}
    >
      <Text style={[type.label, { color: colors.text }]}>{name}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.tight, flexShrink: 1 }}>
        <Text style={[type.chip, { color: look.color, textAlign: 'right' }]}>{look.text}</Text>
        {state === 'confirming' ? (
          <Blink duration={1000}>
            <View style={{ width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: colors.amber }} />
          </Blink>
        ) : null}
      </View>
    </View>
  );
}

/** Replaces the confirm card for a friendly game: nothing to confirm. */
export function FriendlyNote() {
  return (
    <Card style={{ boxShadow: chunky(4, colors.line), paddingVertical: space.cozy, gap: space.xs }}>
      <Text accessibilityRole="header" style={[type.eyebrow, { color: colors.muted }]}>
        Friendly game
      </Text>
      <Text style={[type.chip, { color: colors.text }]}>No result to confirm, and nobody&apos;s rank moves.</Text>
    </Card>
  );
}
