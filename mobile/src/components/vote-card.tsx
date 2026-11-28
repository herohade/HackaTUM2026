import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { tap } from '@/components/tap';
import type { Tally } from '@/features/community/facts';
import { colors, fonts, radius, space, touch, type } from '@/theme/tokens';

type Props = {
  title: string;
  tally: Tally;
  labelOf: (value: string) => string;
  hintOf?: (value: string) => string | undefined;
  onVote: (value: string) => void;
  /** Extra controls under the options, e.g. "suggest other hours". */
  children?: ReactNode;
};

const FOOTER: Record<Tally['source'], (total: number) => string> = {
  host: () => "A host of this spot set this. Votes count again if no host has set it.",
  votes: (total) => `${total} ${total === 1 ? 'vote' : 'votes'}. Tap your answer again to take it back.`,
  osm: () => 'OpenStreetMap says this. Been there? Vote to confirm or correct it.',
  none: () => 'Nobody has said yet. Been there? Tell others.',
};

/**
 * A question about the court, answered by everyone who's been there.
 * Each option is a row whose background fills with its share of the votes.
 */
export function VoteCard({ title, tally, labelOf, hintOf, onVote, children }: Props) {
  return (
    <Card style={{ borderRadius: radius.xl }}>
      <Text accessibilityRole="header" style={[type.section, { color: colors.text }]}>
        {title}
      </Text>
      <View style={{ gap: space.sm }}>
        {tally.options.map((o) => (
          <VoteOption
            key={o.value}
            label={labelOf(o.value)}
            hint={hintOf?.(o.value)}
            votes={o.votes}
            share={tally.total > 0 ? o.votes / tally.total : 0}
            mine={tally.mine === o.value}
            isAnswer={tally.answer === o.value}
            onPress={() => onVote(o.value)}
          />
        ))}
      </View>
      {children}
      <Text style={[type.caption, { color: colors.muted }]}>{FOOTER[tally.source](tally.total)}</Text>
    </Card>
  );
}

type OptionProps = { label: string; hint?: string; votes: number; share: number; mine: boolean; isAnswer: boolean; onPress: () => void };

function VoteOption({ label, hint, votes, share, mine, isAnswer, onPress }: OptionProps) {
  return (
    <Pressable
      accessibilityRole="button"
      aria-selected={mine}
      accessibilityLabel={`${label}, ${votes} ${votes === 1 ? 'vote' : 'votes'}${mine ? ', your vote' : ''}`}
      accessibilityHint={hint}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({
        minHeight: touch,
        borderRadius: radius.sm,
        borderCurve: 'continuous',
        borderWidth: 2,
        borderColor: mine ? colors.primary : colors.line,
        backgroundColor: colors.card,
        overflow: 'hidden',
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <View
        style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.round(share * 100)}%`, backgroundColor: colors.primarySoft }}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.snug, paddingHorizontal: space.md, gap: space.md }}>
        <View style={{ flex: 1, gap: space.xxs }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.tight }}>
            <Text style={[type.label, { color: colors.text, fontFamily: isAnswer ? fonts.bodyHeavy : fonts.bodyBold }]}>{label}</Text>
            {mine ? <Icon name="check" size={16} color={colors.primaryDeep} /> : null}
          </View>
          {hint ? <Text style={[type.caption, { color: colors.muted }]}>{hint}</Text> : null}
        </View>
        <Text style={[type.label, { color: colors.muted, fontVariant: ['tabular-nums'] }]}>{votes}</Text>
      </View>
    </Pressable>
  );
}
