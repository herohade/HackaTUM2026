import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { tap } from '@/components/tap';
import { chunky, colors, radius } from '@/theme/tokens';

/**
 * Square icon-only buttons from the design:
 * - card: white with a small shadow (back, bell) on light screens
 * - float: white over the map ("Centre on my location")
 * - soft: pale purple ("Directions")
 * - night: on purple screens (back)
 */
export type IconButtonVariant = 'card' | 'float' | 'soft' | 'night';

const LOOKS: Record<IconButtonVariant, { bg: string; fg: string; shadow?: string }> = {
  card: { bg: colors.card, fg: colors.text, shadow: chunky(3, colors.line) },
  float: { bg: colors.card, fg: colors.primaryDeep, shadow: chunky(4, colors.floatShadow) },
  soft: { bg: colors.primarySoft, fg: colors.primaryDeep },
  night: { bg: colors.nightRaised, fg: colors.inverse },
};

type Props = {
  icon: IconName;
  /** Required: icon-only buttons need a spoken name ("Back to map", "Notifications, 3 unread"). */
  accessibilityLabel: string;
  onPress: () => void;
  variant?: IconButtonVariant;
  /** 44 to 54; never below 44. */
  size?: number;
  iconSize?: number;
  iconColor?: string;
  /** Small coral dot, e.g. unread notifications. */
  badge?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  variant = 'card',
  size = 46,
  iconSize = 22,
  iconColor,
  badge,
  style,
}: Props) {
  const look = LOOKS[variant];
  const side = Math.max(44, size);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [
        {
          width: side,
          height: side,
          borderRadius: side >= 50 ? radius.lg : radius.md,
          borderCurve: 'continuous',
          backgroundColor: look.bg,
          boxShadow: look.shadow,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.75 : 1,
        },
        style,
      ]}
    >
      <Icon name={icon} size={iconSize} color={iconColor ?? look.fg} />
      {badge ? (
        <View
          style={{
            position: 'absolute',
            right: 8,
            top: 8,
            width: 10,
            height: 10,
            borderRadius: 5,
            backgroundColor: colors.alert,
            borderWidth: 2,
            borderColor: colors.card,
          }}
        />
      ) : null}
    </Pressable>
  );
}
