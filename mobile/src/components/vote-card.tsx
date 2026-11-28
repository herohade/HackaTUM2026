import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { tap } from '@/components/ui';
import type { Tally } from '@/features/community/facts';
import { radius, space, type, useTokens } from '@/theme/tokens';

type Props = {
  title: string;
  tally: Tally;
  labelOf: (value: string) => string;
  hintOf?: (value: string) => string | undefined;
  onVote: (value: string) => void;
  /** Extra controls under the options, e.g. "suggest other hours". */
  children?: ReactNode;
};

/**
 * A question about the court, answered by everyone who's been there.
 * Each option is a row whose background fills with its share of the votes.
 */
export function VoteCard({ title, tally, labelOf, hintOf, onVote, children }: Props) {
  const t = useTokens();
  const footer =
    tally.source === 'votes'
      ? `${tally.total} ${tally.total === 1 ? 'vote' : 'votes'}. Tap your answer again to take it back.`
      : tally.source === 'osm'
        ? 'OpenStreetMap says this. Been there? Vote to confirm or correct it.'
        : 'Nobody has said yet. Been there? Tell others.';

  return (
    <View style={{ backgroundColor: t.card, borderRadius: radius.lg, borderCurve: 'continuous', padding: space.lg, gap: space.md }}>
      <Text style={[type.heading, { color: t.text }]}>{title}</Text>

      <View style={{ gap: space.sm }}>
        {tally.options.map((o) => {
          const share = tally.total > 0 ? o.votes / tally.total : 0;
          const mine = tally.mine === o.value;
          const isAnswer = tally.answer === o.value;
          const hint = hintOf?.(o.value);
          return (
            <Pressable
              key={o.value}
              accessibilityRole="button"
              accessibilityState={{ selected: mine }}
              accessibilityLabel={`${labelOf(o.value)}, ${o.votes} votes${mine ? ', your vote' : ''}`}
              onPress={() => {
                tap();
                onVote(o.value);
              }}
              style={({ pressed }) => ({
                borderRadius: radius.sm,
                borderCurve: 'continuous',
                borderWidth: mine ? 2 : 1,
                borderColor: mine ? t.primary : t.line,
                overflow: 'hidden',
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <View
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: `${Math.round(share * 100)}%`,
                  backgroundColor: t.line,
                }}
              />
              <View style={{ flexDirection: 'row', alignItems: 'center', padding: space.md, gap: space.md }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[type.label, { color: t.text, fontWeight: isAnswer ? '800' : '600' }]}>
                    {labelOf(o.value)}
                    {mine ? '  ✓' : ''}
                  </Text>
                  {hint ? <Text style={[type.small, { color: t.muted }]}>{hint}</Text> : null}
                </View>
                <Text style={[type.label, { color: t.muted, fontVariant: ['tabular-nums'] }]}>{o.votes}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      {children}
      <Text style={[type.small, { color: t.muted }]}>{footer}</Text>
    </View>
  );
}
