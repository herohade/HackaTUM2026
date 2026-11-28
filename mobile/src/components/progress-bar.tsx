import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { colors } from '@/theme/tokens';

type Props = {
  /** 0 to 1. */
  value: number;
  /** Spoken name: "Season progress", "Time left to accept". */
  accessibilityLabel: string;
  /** What the screen reader announces as the current value, e.g. seconds left. */
  accessibilityValue?: { min: number; max: number; now: number };
  height?: number;
  fill?: string;
  track?: string;
  /** Grow from zero on mount (cpGrow, season bar). Off for live countdowns. */
  growIn?: boolean;
};

/** Rounded progress bar: season progress, the match-request countdown. */
export function ProgressBar({
  value,
  accessibilityLabel,
  accessibilityValue,
  height = 12,
  fill = colors.orange,
  track = colors.primarySoft,
  growIn = false,
}: Props) {
  const clamped = Math.min(1, Math.max(0, value));
  const reduced = useReducedMotion();
  const width = useSharedValue(growIn && !reduced ? 0 : clamped);

  useEffect(() => {
    // Countdowns tick every 100 ms; a short linear step keeps them smooth.
    width.value = reduced
      ? clamped
      : withTiming(clamped, { duration: growIn ? 1000 : 100, easing: growIn ? Easing.out(Easing.cubic) : Easing.linear });
  }, [clamped, reduced, growIn, width]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${width.value * 100}%` }));

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={accessibilityValue ?? { min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}
    >
      <Animated.View style={[{ height, borderRadius: height / 2, backgroundColor: fill }, fillStyle]} />
    </View>
  );
}
