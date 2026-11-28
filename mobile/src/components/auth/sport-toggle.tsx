/**
 * "What do you play?" toggles on Pick your home spot (Onboarding.dc.html):
 * 46 tall, purple with a chunky shadow when on, white when off. Not the shared
 * `Chip`, whose look the map header depends on.
 */
import { Pressable, Text } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { tap } from '@/components/tap';
import { chunky, colors, radius, type } from '@/theme/tokens';

const HEIGHT = 46;
const PADDING_X = 18;
const DEPTH = 3;
const FADE_MS = 180;

type Props = { label: string; on: boolean; onPress: () => void };

export function SportToggle({ label, on, onPress }: Props) {
  const reduced = useReducedMotion();
  return (
    <Pressable
      // A toggle button with a checked state is what screen readers announce as "on" / "off".
      accessibilityRole="togglebutton"
      accessibilityLabel={label}
      aria-checked={on}
      onPress={() => {
        tap();
        onPress();
      }}
    >
      {({ pressed }) => (
        <Animated.View
          style={{
            height: HEIGHT,
            paddingHorizontal: PADDING_X,
            borderRadius: radius.pill,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: on ? colors.primary : colors.card,
            // The same "3D" press as Button: it sinks onto its shadow.
            boxShadow: pressed ? undefined : chunky(DEPTH, on ? colors.primaryShadow : colors.line),
            transform: [{ translateY: pressed ? DEPTH : 0 }],
            transitionProperty: 'backgroundColor',
            transitionDuration: reduced ? 0 : FADE_MS,
          }}
        >
          <Text numberOfLines={1} style={[type.label, { color: on ? colors.inverse : colors.text }]}>
            {label}
          </Text>
        </Animated.View>
      )}
    </Pressable>
  );
}
