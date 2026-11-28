import type { ReactNode } from 'react';
import { Pressable, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { tap } from '@/components/tap';
import { chunky, colors, radius, space, type } from '@/theme/tokens';

/**
 * Button looks from the design:
 * - primary: purple with a chunky shadow ("Confirm result", "Turn on location")
 * - orange: the main call to action ("Check in", "Accept and play")
 * - white: white on purple screens ("Continue with Google", "Game done?")
 * - card: white on light screens ("I made a mistake, fix my score")
 * - outline / outlineNight: bordered, on light / on purple screens ("Not now")
 * - ghost / ghostNight: text only ("Just look at the map first", "Back to home")
 * - danger: red text only ("Delete my account and data")
 */
export type ButtonVariant = 'primary' | 'orange' | 'white' | 'card' | 'outline' | 'outlineNight' | 'ghost' | 'ghostNight' | 'danger';

/** lg: Fredoka 20, 60 tall (screen's main action). md: 54 tall. sm: 44 tall (inside cards). */
export type ButtonSize = 'lg' | 'md' | 'sm';

type Look = { bg: string; fg: string; shadow?: string; border?: string };

const LOOKS: Record<ButtonVariant, Look> = {
  primary: { bg: colors.primary, fg: colors.inverse, shadow: colors.primaryShadow },
  orange: { bg: colors.orange, fg: colors.text, shadow: colors.orangeShadow },
  white: { bg: colors.card, fg: colors.text, shadow: colors.whiteShadow },
  card: { bg: colors.card, fg: colors.text, shadow: colors.line },
  outline: { bg: 'transparent', fg: colors.text, border: colors.outline },
  outlineNight: { bg: 'transparent', fg: colors.inverse, border: colors.lilac },
  ghost: { bg: 'transparent', fg: colors.primaryDeep },
  ghostNight: { bg: 'transparent', fg: colors.onNightMuted },
  danger: { bg: 'transparent', fg: colors.danger },
};

const SIZES = {
  lg: { height: 60, radius: radius.xxl, depth: 6, label: type.cta },
  md: { height: 54, radius: radius.xl, depth: 5, label: type.button },
  sm: { height: 44, radius: radius.sm, depth: 4, label: type.label },
} as const satisfies Record<ButtonSize, { height: number; radius: number; depth: number; label: object }>;

type Props = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Second line under the label ("One more set settles it"). */
  subtitle?: string;
  icon?: IconName;
  /** A drawing before the label that isn't one of our icons (Google's "G"). Takes the place of `icon`. */
  leading?: ReactNode;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Height, radius or margins where a design screen differs from the size's defaults. */
  style?: StyleProp<ViewStyle>;
  /** The label's font size or spacing where a design screen differs from the size's defaults. */
  labelStyle?: StyleProp<TextStyle>;
  /** Depth of the chunky shadow, where a design screen differs from the size's default. 0 is flat. */
  depth?: number;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  subtitle,
  icon,
  leading,
  disabled,
  accessibilityLabel,
  accessibilityHint,
  style,
  labelStyle,
  depth: depthOverride,
}: Props) {
  const look = LOOKS[variant];
  const dims = SIZES[size];
  const depth = depthOverride ?? dims.depth;
  const raised = look.shadow !== undefined && depth > 0;
  const height = subtitle ? dims.height + 6 : dims.height;
  const onLight = variant === 'white' || variant === 'card';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      aria-disabled={!!disabled}
      disabled={disabled}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [
        {
          minHeight: Math.max(height, 44),
          borderRadius: dims.radius,
          borderCurve: 'continuous',
          backgroundColor: look.bg,
          borderWidth: look.border ? 2 : 0,
          borderColor: look.border,
          paddingHorizontal: space.gutter,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.45 : 1,
          // The "3D" press: the button sinks onto its shadow.
          boxShadow: look.shadow && raised && !pressed ? chunky(depth, look.shadow) : undefined,
          transform: [{ translateY: raised && pressed ? depth : 0 }],
        },
        !raised && pressed ? { opacity: 0.7 } : null,
        style,
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.snug }}>
        {leading ?? (icon ? <Icon name={icon} size={22} color={onLight ? colors.primary : look.fg} /> : null)}
        <Text style={[dims.label, { color: look.fg, textAlign: 'center' }, labelStyle]}>{label}</Text>
      </View>
      {subtitle ? (
        <Text style={[type.caption, { color: variant === 'primary' ? colors.onNightMuted : look.fg, textAlign: 'center' }]}>
          {subtitle}
        </Text>
      ) : null}
    </Pressable>
  );
}
