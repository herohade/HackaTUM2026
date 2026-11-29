import { Pressable, Text, View } from 'react-native';

import { Card } from '@/components/card';
import { Blink } from '@/components/motion';
import { tap } from '@/components/tap';
import type { ConfirmState } from '@/features/games/match-result';
import { t } from '@/features/i18n';
import { chunky, colors, space, touch, type } from '@/theme/tokens';

const STATE_COLOR: Record<ConfirmState, string> = {
  'not-yet': colors.muted,
  confirmed: colors.good,
  confirming: colors.amber,
  different: colors.amber,
  'no-answer': colors.muted,
};

/** There is no pronoun on a profile, so "Confirming on her phone" (design) uses the name. */
function stateText(state: ConfirmState, theirName: string): string {
  switch (state) {
    case 'not-yet':
      return t('confirm.notYet');
    case 'confirmed':
      return t('confirm.confirmed');
    case 'confirming':
      return t('confirm.onTheirPhone', { name: theirName });
    case 'different':
      return t('confirm.noMatch');
    case 'no-answer':
      return t('confirm.noAnswer');
  }
}

const DOT = 8;

type Props = {
  theirName: string;
  states: { mine: ConfirmState; theirs: ConfirmState };
  /** "Scores differ?" in the header; shown only when given. */
  onScoresDiffer?: () => void;
};

/** "Both players confirm": where each side's confirmation stands. */
export function ConfirmCard({ theirName, states, onScoresDiffer }: Props) {
  return (
    <Card style={{ boxShadow: chunky(4, colors.line), paddingVertical: space.cozy, gap: space.snug }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
        <Text accessibilityRole="header" style={[type.eyebrow, { color: colors.muted, flexShrink: 1 }]}>
          {t('confirm.title')}
        </Text>
        {onScoresDiffer ? <ScoresDiffer onPress={onScoresDiffer} /> : null}
      </View>
      <Row name={t('common.you')} text={stateText(states.mine, theirName)} state={states.mine} />
      <Row name={theirName} text={stateText(states.theirs, theirName)} state={states.theirs} />
    </Card>
  );
}

function ScoresDiffer({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityHint={t('confirm.differHint')}
      hitSlop={space.sm}
      onPress={() => {
        tap();
        onPress();
      }}
      style={{ minHeight: touch, justifyContent: 'center' }}
    >
      {({ pressed }) => <Text style={[type.chip, { color: pressed ? colors.text : colors.primaryDeep }]}>{t('confirm.differ')}</Text>}
    </Pressable>
  );
}

function Row({ name, text, state }: { name: string; text: string; state: ConfirmState }) {
  const color = STATE_COLOR[state];
  return (
    <View
      accessible
      accessibilityLabel={`${name}: ${text}`}
      accessibilityLiveRegion="polite"
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}
    >
      <Text style={[type.label, { color: colors.text, flexShrink: 1 }]} numberOfLines={1}>
        {name}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.tight, flexShrink: 1 }}>
        <Text style={[type.chip, { color, textAlign: 'right' }]}>{text}</Text>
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
        {t('confirm.friendly')}
      </Text>
      <Text style={[type.chip, { color: colors.text }]}>{t('confirm.friendlyNote')}</Text>
    </Card>
  );
}
