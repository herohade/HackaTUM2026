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
        // Stretched and centred rather than sized to the text: a box exactly as wide as
        // the text can lose a pixel to rounding on Android, which pushed Welcome's
        // "...map first" onto a hidden second line after the screen was remounted.
        <Text
          style={[
            type.label,
            {
              alignSelf: 'stretch',
              textAlign: 'center',
              fontFamily: look.fontFamily,
              color: pressed ? look.pressed : look.color,
              textDecorationLine: 'underline',
            },
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}
