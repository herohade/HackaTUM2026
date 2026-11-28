import { Pressable, Text, View } from 'react-native';

import { tap } from '@/components/tap';
import { colors, radius, space, touch, type } from '@/theme/tokens';

type Props<T extends string> = {
  tabs: readonly { id: T; label: string }[];
  value: T;
  onChange: (tab: T) => void;
  /** Spoken name of the switch: "Ranking scope". */
  accessibilityLabel: string;
};

/** The Ranks segmented control: "My spot" / "Sendling" / "Munich". */
export function RankTabs<T extends string>({ tabs, value, onChange, accessibilityLabel }: Props<T>) {
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={{
        flexDirection: 'row',
        gap: space.tight,
        padding: space.xs,
        borderRadius: radius.xl,
        borderCurve: 'continuous',
        backgroundColor: colors.track,
      }}
    >
      {tabs.map((tab) => {
        const selected = tab.id === value;
        return (
          <Pressable
            key={tab.id}
            accessibilityRole="tab"
            aria-selected={selected}
            onPress={() => {
              tap();
              onChange(tab.id);
            }}
            style={{
              flex: 1,
              height: touch,
              paddingHorizontal: space.xs,
              borderRadius: radius.md,
              borderCurve: 'continuous',
              backgroundColor: selected ? colors.card : 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text numberOfLines={1} style={[type.chip, { color: selected ? colors.primaryText : colors.body }]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
