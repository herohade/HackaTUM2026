import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { useT } from '@/features/i18n';
import { colors, type } from '@/theme/tokens';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type Props = {
  /** 0 to 1. */
  value: number;
  color?: string;
  size?: number;
  strokeWidth?: number;
  /** Text in the middle; defaults to the percentage. */
  label?: string;
};

/** Quest progress ring that draws itself in (cpRing). Read out as "67 percent done". */
export function ProgressRing({ value, color = colors.teal, size = 46, strokeWidth = 5, label }: Props) {
  const t = useT();
  const clamped = Math.min(1, Math.max(0, value));
  const percent = Math.round(clamped * 100);
  const r = (size - strokeWidth) / 2 - 0.5;
  const circumference = 2 * Math.PI * r;
  const reduced = useReducedMotion();
  const drawn = useSharedValue(reduced ? clamped : 0);

  useEffect(() => {
    drawn.value = reduced ? clamped : withTiming(clamped, { duration: 1200, easing: Easing.out(Easing.cubic) });
  }, [clamped, reduced, drawn]);

  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: circumference * (1 - drawn.value) }));

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('progress.percent', { percent })}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colors.track} strokeWidth={strokeWidth} />
        {clamped > 0 ? (
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            animatedProps={animatedProps}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
      <Text style={[type.tab, { color: colors.text, fontSize: 11 }]}>{label ?? `${percent}%`}</Text>
    </View>
  );
}
