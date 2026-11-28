import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Icon } from '@/components/icon';
import { RiseIn, Wobble } from '@/components/motion';
import { entryLabel } from '@/components/ranks-profile/rank-row';
import { tap } from '@/components/tap';
import { formatPoints, type Board, type BoardEntry } from '@/features/coins/ranks-board';
import { colors, fonts, radius, space, type } from '@/theme/tokens';

/** Each place's look, from the design: gold first in the middle, purple second, teal third. */
const PLACES = [
  { place: 1, avatar: 60, avatarColor: colors.orangeLight, block: 118, fill: colors.orange, ink: colors.text, number: type.hero, delay: 0 },
  { place: 2, avatar: 50, avatarColor: colors.lilac, block: 92, fill: colors.primary, ink: colors.inverse, number: type.title, delay: 120 },
  { place: 3, avatar: 50, avatarColor: colors.mint, block: 70, fill: colors.teal, ink: colors.onTeal, number: type.heading, delay: 240 },
] as const;

type Place = (typeof PLACES)[number];

const NAME_STYLE = [type.caption, { fontFamily: fonts.bodyHeavy, textAlign: 'center' }] as const;

type Props = {
  podium: Board['podium'];
  mineNoun: string;
  /** Spots open their court. */
  onPressEntry?: (entry: BoardEntry) => void;
};

/** The top three on blocks that rise in, second · first · third. */
export function Podium({ podium, mineNoun, onPressEntry }: Props) {
  const [first, second, third] = PLACES;
  return (
    <View
      accessibilityRole="list"
      style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: space.snug, minHeight: 232 }}
    >
      <Step place={second} entry={podium[1]} mineNoun={mineNoun} onPressEntry={onPressEntry} />
      <Step place={first} entry={podium[0]} mineNoun={mineNoun} onPressEntry={onPressEntry} />
      <Step place={third} entry={podium[2]} mineNoun={mineNoun} onPressEntry={onPressEntry} />
    </View>
  );
}

type StepProps = { place: Place; entry?: BoardEntry; mineNoun: string; onPressEntry?: (entry: BoardEntry) => void };

function Step({ place, entry, mineNoun, onPressEntry }: StepProps) {
  const body = (
    <>
      {place.place === 1 ? (
        <Wobble degrees={6} lift={5} duration={2400}>
          <Icon name="crown" size={24} color={colors.orange} outlineColor={colors.amber} />
        </Wobble>
      ) : null}
      {entry ? (
        <Avatar name={entry.name} id={entry.id} size={place.avatar} ring color={place.avatarColor} />
      ) : (
        <EmptySeat size={place.avatar} />
      )}
      <StepName entry={entry} />
      <RiseIn
        delay={place.delay}
        style={{
          width: '100%',
          height: place.block,
          borderTopLeftRadius: radius.lg,
          borderTopRightRadius: radius.lg,
          backgroundColor: place.fill,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={[place.number, { color: place.ink }]}>{entry?.rank ?? place.place}</Text>
        {entry ? <Text style={[NAME_STYLE, { color: place.ink, fontVariant: ['tabular-nums'] }]}>{formatPoints(entry.points)}</Text> : null}
      </RiseIn>
    </>
  );
  return (
    <StepFrame entry={entry} mineNoun={mineNoun} onPressEntry={onPressEntry}>
      {body}
    </StepFrame>
  );
}

/** The column: tappable for spots, a plain labelled view otherwise. */
function StepFrame({ entry, mineNoun, onPressEntry, children }: Omit<StepProps, 'place'> & { children: ReactNode }) {
  const style = { flex: 1, minWidth: 0, alignItems: 'center', gap: space.tight } as const;
  const label = entry ? entryLabel(entry, mineNoun) : 'Free place, nobody has points yet';
  if (entry && onPressEntry) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint="Opens the spot"
        onPress={() => {
          tap();
          onPressEntry(entry);
        }}
        style={({ pressed }) => [style, { opacity: pressed ? 0.85 : 1 }]}
      >
        {children}
      </Pressable>
    );
  }
  return (
    <View accessible accessibilityLabel={label} style={style}>
      {children}
    </View>
  );
}

/** The name under the avatar; yours sits on a purple tag so you spot yourself on the podium. */
function StepName({ entry }: { entry?: BoardEntry }) {
  if (!entry) return <Text style={[NAME_STYLE, { color: colors.muted }]}>Up for grabs</Text>;
  if (!entry.mine) {
    return (
      <Text style={[NAME_STYLE, { color: colors.text, maxWidth: '100%' }]} numberOfLines={1}>
        {entry.name}
      </Text>
    );
  }
  return (
    <View style={{ maxWidth: '100%', paddingHorizontal: space.sm, borderRadius: radius.pill, backgroundColor: colors.primary }}>
      <Text style={[NAME_STYLE, { color: colors.inverse }]} numberOfLines={1}>
        {entry.name}
      </Text>
    </View>
  );
}

function EmptySeat({ size }: { size: number }) {
  return (
    <View
      aria-hidden
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.track, borderWidth: 4, borderColor: colors.card }}
    />
  );
}
