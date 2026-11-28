import { Pressable, Text } from 'react-native';

import { tap } from '@/components/tap';
import { chunky, colors, radius, space, type } from '@/theme/tokens';

type Props = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
};

/** Toggle chip ("Live now", "Table tennis" filters): purple when on, white with a shadow when off. */
export function Chip({ label, selected = false, onPress, accessibilityLabel }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      // aria-selected, not accessibilityState: react-native-web 0.21 ignores accessibilityState; RN maps both.
      aria-selected={selected}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({
        // Never squeezed: in a horizontal ScrollView the row scrolls, the label doesn't wrap onto a hidden line.
        flexShrink: 0,
        minHeight: 44,
        paddingHorizontal: space.lg,
        borderRadius: radius.pill,
        backgroundColor: selected ? colors.primary : colors.card,
        boxShadow: selected ? undefined : chunky(3, colors.floatShadow),
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Text numberOfLines={1} textBreakStrategy="simple" style={[type.chip, { flexShrink: 0, color: selected ? colors.inverse : colors.text }]}>
        {label}
      </Text>
    </Pressable>
  );
}
