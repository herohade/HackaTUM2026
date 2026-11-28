import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { tap } from '@/components/tap';
import { chunky, colors, fonts, radius, space, type } from '@/theme/tokens';

/** White card holding the settings switches. */
export function SettingsCard({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        backgroundColor: colors.card,
        borderRadius: radius.xl,
        borderCurve: 'continuous',
        paddingVertical: space.xs,
        paddingHorizontal: space.lg,
        boxShadow: chunky(4, colors.line),
      }}
    >
      {children}
    </View>
  );
}

type RowProps = {
  label: string;
  hint: string;
  value: boolean;
  onChange: (value: boolean) => void;
};

/** One setting: label and hint, with a switch. The whole row toggles it, so it's an easy target. */
export function SettingRow({ label, hint, value, onChange }: RowProps) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={hint}
      aria-checked={value}
      onPress={() => {
        tap();
        onChange(!value);
      }}
      style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}
    >
      <View style={{ flex: 1 }}>
        <Text style={[type.label, { color: colors.text }]}>{label}</Text>
        <Text style={[type.tab, { fontFamily: fonts.bodyBold, color: colors.muted }]}>{hint}</Text>
      </View>
      <Toggle on={value} />
    </Pressable>
  );
}

const TRACK_WIDTH = 56;
const TRACK_HEIGHT = 32;
const KNOB = 24;
const KNOB_INSET = (TRACK_HEIGHT - KNOB) / 2;

/** The switch's look: purple track when on, lilac-grey when off; the knob slides over 0.2 s. */
function Toggle({ on }: { on: boolean }) {
  const reduced = useReducedMotion();
  const duration = reduced ? 0 : 200;
  return (
    <View aria-hidden style={{ width: TRACK_WIDTH, height: 44, justifyContent: 'center' }}>
      <Animated.View
        style={{
          width: TRACK_WIDTH,
          height: TRACK_HEIGHT,
          borderRadius: TRACK_HEIGHT / 2,
          backgroundColor: on ? colors.primary : colors.outline,
          transitionProperty: 'backgroundColor',
          transitionDuration: duration,
        }}
      >
        <Animated.View
          style={{
            position: 'absolute',
            top: KNOB_INSET,
            left: on ? TRACK_WIDTH - KNOB - KNOB_INSET : KNOB_INSET,
            width: KNOB,
            height: KNOB,
            borderRadius: KNOB / 2,
            backgroundColor: colors.card,
            transitionProperty: 'left',
            transitionDuration: duration,
          }}
        />
      </Animated.View>
    </View>
  );
}
