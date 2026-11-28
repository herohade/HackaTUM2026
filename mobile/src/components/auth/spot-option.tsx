/** One spot in "Pick your home spot": a radio card with a coloured tile, name and details. */
import { Pressable, Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { Animate, RISE_EASING } from '@/components/motion';
import { tap } from '@/components/tap';
import type { Sport } from '@/features/courts/osm';
import { art, colors, fonts, radius, space, type } from '@/theme/tokens';

const TILE = 46;
const TILE_DOT = 22;
const RADIO = 26;
const BORDER = 3;
const MIN_HEIGHT = 72;
/** The ring recolours a touch faster than the fill pops, so the pick reads as one movement. */
const RING_MS = 180;
const FILL_MS = 260;

/** Table tennis is coral, streetball orange (as in the design); other sports violet. */
function tileColors(sport: Sport): { tile: string; dot: string } {
  if (sport === 'table_tennis') return { tile: colors.coralSoft, dot: colors.coral };
  if (sport === 'basketball') return { tile: art.peach, dot: art.basketball };
  return { tile: colors.primarySoft, dot: colors.lilac };
}

type Props = { name: string; meta: string; sport: Sport; selected: boolean; onPress: () => void };

export function SpotOption({ name, meta, sport, selected, onPress }: Props) {
  const reduced = useReducedMotion();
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
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
      <Animated.View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          minHeight: MIN_HEIGHT,
          paddingVertical: 0,
          paddingHorizontal: space.cozy,
          borderWidth: BORDER,
          borderColor: ring,
          borderRadius: radius.xl,
          borderCurve: 'continuous',
          backgroundColor: colors.card,
          transitionProperty: 'borderColor',
          transitionDuration: reduced ? 0 : RING_MS,
        }}
      >
        <View style={{ width: TILE, height: TILE, borderRadius: radius.sm, backgroundColor: tile, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: TILE_DOT, height: TILE_DOT, borderRadius: TILE_DOT / 2, backgroundColor: dot }} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[type.body, { fontFamily: fonts.bodyHeavy, color: colors.text }]} numberOfLines={1}>
            {name}
          </Text>
          <Text style={[type.caption, { color: colors.muted }]}>{meta}</Text>
        </View>
        <Radio selected={selected} reduced={reduced} />
      </Animated.View>
    </Pressable>
  );
}

/** The ring recolours and the purple fill grows out of the middle with a small overshoot. */
function Radio({ selected, reduced }: { selected: boolean; reduced: boolean }) {
  const ring = selected ? colors.primary : colors.track;
  return (
    <Animated.View
      style={{
        width: RADIO,
        height: RADIO,
        borderRadius: RADIO / 2,
        borderWidth: BORDER,
        borderColor: ring,
        backgroundColor: colors.card,
        alignItems: 'center',
        justifyContent: 'center',
        transitionProperty: 'borderColor',
        transitionDuration: reduced ? 0 : RING_MS,
      }}
    >
      <Animated.View
        style={{
          width: RADIO - 2 * BORDER,
          height: RADIO - 2 * BORDER,
          borderRadius: RADIO / 2,
          backgroundColor: colors.primary,
          transform: [{ scale: selected ? 1 : 0 }],
          transitionProperty: 'transform',
          transitionDuration: reduced ? 0 : FILL_MS,
          transitionTimingFunction: RISE_EASING,
        }}
      />
    </Animated.View>
  );
}

const SHIMMER_MS = 1200;
const SHIMMER_STAGGER_MS = 150;

/** A spot row while we wait for your location: same size as a real row, softly pulsing. */
export function SpotOptionSkeleton({ index }: { index: number }) {
  return (
    <Animate
      loop
      duration={SHIMMER_MS}
      delay={index * SHIMMER_STAGGER_MS}
      keyframes={{ '0%': { opacity: 1 }, '50%': { opacity: 0.5 }, '100%': { opacity: 1 } }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        height: MIN_HEIGHT,
        paddingHorizontal: space.cozy,
        borderWidth: BORDER,
        borderColor: colors.line,
        borderRadius: radius.xl,
        borderCurve: 'continuous',
        backgroundColor: colors.card,
      }}
    >
      <View style={{ width: TILE, height: TILE, borderRadius: radius.sm, backgroundColor: colors.line }} />
      <View style={{ flex: 1, gap: space.sm }}>
        <View style={{ width: '62%', height: 14, borderRadius: radius.pill, backgroundColor: colors.line }} />
        <View style={{ width: '40%', height: 10, borderRadius: radius.pill, backgroundColor: colors.line }} />
      </View>
      <View style={{ width: RADIO, height: RADIO, borderRadius: RADIO / 2, borderWidth: BORDER, borderColor: colors.line }} />
    </Animate>
  );
}
