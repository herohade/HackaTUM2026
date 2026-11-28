import { Pressable, Text, View } from 'react-native';

import { tap } from '@/components/tap';
import type { RankTab } from '@/features/coins/ranks-board';
import { colors, radius, space, touch, type } from '@/theme/tokens';

const TABS: { id: RankTab; label: string }[] = [
  { id: 'districts', label: 'Districts' },
  { id: 'spots', label: 'Spots' },
  { id: 'buddies', label: 'Buddies' },
];

/** The "Ranking type" switch: Districts / Spots / Buddies. */
export function RankTabs({ value, onChange }: { value: RankTab; onChange: (tab: RankTab) => void }) {
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel="Ranking type"
      style={{
        flexDirection: 'row',
        gap: space.tight,
        padding: space.xs,
        borderRadius: radius.xl,
        borderCurve: 'continuous',
        backgroundColor: colors.track,
      }}
    >
      {TABS.map((tab) => {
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
              borderRadius: radius.md,
              borderCurve: 'continuous',
              backgroundColor: selected ? colors.card : 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={[type.chip, { color: selected ? colors.primaryText : colors.body }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
