/**
 * Labelled text input of the sign-in screens (Log in, Sign up, Reset password):
 * white, 56 tall, a lilac border that turns violet on focus and coral with a problem.
 */
import { useState, type ReactNode, type Ref } from 'react';
import { Text, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { colors, fonts, radius, space, type } from '@/theme/tokens';

const INPUT_HEIGHT = 56;

type Props = Omit<TextInputProps, 'style' | 'accessibilityLabel'> & {
  label: string;
  /** Shown under the input and read out when it appears. */
  problem?: string;
  /** Inside the input on the right, e.g. the password's Show / Hide. */
  accessory?: ReactNode;
  /** Room on the right for the accessory. */
  accessoryWidth?: number;
  ref?: Ref<TextInputInstance>;
};

function borderFor(hasProblem: boolean, focused: boolean): string {
  if (hasProblem) return colors.coral;
  if (focused) return colors.primary;
  return colors.outline;
}

export function AuthField({ label, problem, accessory, accessoryWidth = 0, ref, onFocus, onBlur, ...input }: Props) {
  const [focused, setFocused] = useState(false);
  const borderColor = borderFor(!!problem, focused);
  return (
    <View style={{ gap: space.tight }}>
      <Text style={[type.chip, { color: colors.text }]}>{label}</Text>
      <View>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={colors.muted}
          selectionColor={colors.primary}
          autoCorrect={false}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...input}
          style={{
            minHeight: INPUT_HEIGHT,
            borderRadius: radius.lg,
            borderCurve: 'continuous',
            borderWidth: 2,
            borderColor,
            backgroundColor: colors.card,
            paddingLeft: space.lg,
            paddingRight: space.lg + accessoryWidth,
            fontFamily: fonts.bodyBold,
            fontSize: 16,
            color: colors.text,
          }}
        />
        {accessory ? <View style={{ position: 'absolute', right: space.tight, top: space.tight, bottom: space.tight }}>{accessory}</View> : null}
      </View>
      {problem ? (
        <Text accessibilityLiveRegion="polite" style={[type.caption, { color: colors.danger }]}>
          {problem}
        </Text>
      ) : null}
    </View>
  );
}
