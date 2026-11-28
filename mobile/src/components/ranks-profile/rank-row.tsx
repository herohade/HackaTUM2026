import { Pressable, Text, View } from 'react-native';

import { tap } from '@/components/tap';
import { formatPoints, ordinal, type BoardEntry } from '@/features/coins/ranks-board';
import { chunky, colors, radius, space, type } from '@/theme/tokens';

/** The purple "You" tag on your own row. */
export function YouTag() {
  return (
    <View
      aria-hidden
      style={{
        height: 26,
        paddingHorizontal: space.snug,
        borderRadius: radius.pill,
        backgroundColor: colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={[type.tab, { color: colors.inverse }]}>You</Text>
    </View>
  );
}

/** Spoken summary of a place: "4th, Maxvorstadt, 870 coins, your district". */
export function entryLabel(entry: BoardEntry, mineNoun: string): string {
  const parts = [ordinal(entry.rank), entry.name, `${formatPoints(entry.points)} coins`];
  if (entry.mine) parts.push(mineNoun);
  return parts.join(', ');
}

type Props = {
  entry: BoardEntry;
  /** How your own entry is spoken: "your district", "your home spot", "you". */
  mineNoun: string;
  /** Spots open their court; districts and buddies aren't tappable. */
  onPress?: () => void;
};

/** One place below the podium: rank, name, your tag, points. */
export function RankRow({ entry, mineNoun, onPress }: Props) {
  const content = (
    <>
      <Text style={[type.subhead, { width: 26, color: colors.muted, fontVariant: ['tabular-nums'] }]}>{entry.rank}</Text>
      <Text style={[type.label, { flex: 1, color: colors.text }]} numberOfLines={1}>
        {entry.name}
      </Text>
      {entry.mine ? <YouTag /> : null}
      <Text style={[type.label, { color: colors.text, fontVariant: ['tabular-nums'] }]}>{formatPoints(entry.points)}</Text>
    </>
  );
  const style = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 54,
    paddingHorizontal: space.cozy,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: entry.mine ? colors.primarySoft : colors.card,
    boxShadow: chunky(3, colors.line),
  } as const;
  const label = entryLabel(entry, mineNoun);

  if (!onPress) {
    return (
      <View accessible accessibilityLabel={label} style={style}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Opens the spot"
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [style, { opacity: pressed ? 0.8 : 1 }]}
    >
      {content}
    </Pressable>
  );
}

/** "···" between the top of the board and your own row further down. */
export function RankGap() {
  return (
    <Text aria-hidden style={[type.label, { color: colors.muted, textAlign: 'center' }]}>
      ···
    </Text>
  );
}
