import { Pressable, Text } from 'react-native';

import { tap } from '@/components/tap';
import { colors, fonts, touch, type } from '@/theme/tokens';

/**
 * The underlined text links at the bottom of Welcome ("Just look at the map
 * first", lilac on purple, bold) and Offline ("Back to home", purple on light,
 * extra bold). Pressed takes the design's hover colour.
 */
const LOOKS = {
  night: { color: colors.onNightMuted, pressed: colors.inverse, fontFamily: fonts.bodyBold },
  light: { color: colors.primaryDeep, pressed: colors.text, fontFamily: fonts.bodyHeavy },
} as const;

type Props = {
  label: string;
  onPress: () => void;
  tone: keyof typeof LOOKS;
  accessibilityHint?: string;
};

export function TextLink({ label, onPress, tone, accessibilityHint }: Props) {
  const look = LOOKS[tone];
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityHint={accessibilityHint}
      onPress={() => {
        tap();
        onPress();
      }}
      style={{ minHeight: touch, alignItems: 'center', justifyContent: 'center' }}
    >
      {({ pressed }) => (
        <Text
          style={[
            type.label,
            { fontFamily: look.fontFamily, color: pressed ? look.pressed : look.color, textDecorationLine: 'underline' },
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}
