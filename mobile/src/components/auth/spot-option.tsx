/** One spot in "Pick your home spot": a radio card with a coloured tile, name and details. */
import { Pressable, Text, View } from 'react-native';

import { tap } from '@/components/tap';
import type { Sport } from '@/features/courts/osm';
import { art, colors, fonts, radius, space, type } from '@/theme/tokens';

const TILE = 46;
const TILE_DOT = 22;
const RADIO = 26;
const BORDER = 3;

/** Table tennis is coral, streetball orange (as in the design); other sports violet. */
function tileColors(sport: Sport): { tile: string; dot: string } {
  if (sport === 'table_tennis') return { tile: colors.coralSoft, dot: colors.coral };
  if (sport === 'basketball') return { tile: art.peach, dot: art.basketball };
  return { tile: colors.primarySoft, dot: colors.lilac };
}

type Props = { name: string; meta: string; sport: Sport; selected: boolean; onPress: () => void };

export function SpotOption({ name, meta, sport, selected, onPress }: Props) {
  const { tile, dot } = tileColors(sport);
  const ring = selected ? colors.primary : colors.track;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`${name}, ${meta}`}
      aria-checked={selected}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        minHeight: 72,
        paddingVertical: space.snug,
        paddingHorizontal: space.cozy,
        borderWidth: BORDER,
        borderColor: ring,
        borderRadius: radius.xl,
        borderCurve: 'continuous',
        backgroundColor: colors.card,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={{ width: TILE, height: TILE, borderRadius: radius.sm, backgroundColor: tile, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: TILE_DOT, height: TILE_DOT, borderRadius: TILE_DOT / 2, backgroundColor: dot }} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[type.body, { fontFamily: fonts.bodyHeavy, color: colors.text }]} numberOfLines={2}>
          {name}
        </Text>
        <Text style={[type.caption, { color: colors.muted }]}>{meta}</Text>
      </View>
      <View
        style={{
          width: RADIO,
          height: RADIO,
          borderRadius: RADIO / 2,
          borderWidth: BORDER,
          borderColor: ring,
          backgroundColor: selected ? colors.primary : colors.card,
        }}
      />
    </Pressable>
  );
}
