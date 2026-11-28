import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { tap } from '@/components/tap';
import { DISTRICTS_BY_NAME, type District, type DistrictId } from '@/features/districts/districts';
import { chunky, colors, radius, space, touch, type } from '@/theme/tokens';

type Props = {
  value: DistrictId | undefined;
  onChange: (id: DistrictId) => void;
  /** Spoken name of the group. */
  accessibilityLabel: string;
};

/**
 * Pick one of Munich's 25 districts, on a purple screen. Chips use the
 * welcome buttons' looks: lilac outline when off, white with a chunky shadow
 * and a tick when on.
 */
export function DistrictPicker({ value, onChange, accessibilityLabel }: Props) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}
    >
      {DISTRICTS_BY_NAME.map((d) => (
        <DistrictChip key={d.id} district={d} selected={d.id === value} onPress={() => onChange(d.id)} />
      ))}
    </View>
  );
}

function DistrictChip({ district, selected, onPress }: { district: District; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={district.name}
      // aria-checked, not accessibilityState: react-native-web 0.21 only reads the aria prop; native reads both.
      aria-checked={selected}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({
        minHeight: touch,
        paddingHorizontal: space.cozy,
        borderRadius: radius.pill,
        borderWidth: 2,
        borderColor: selected ? colors.card : colors.lilac,
        backgroundColor: selected ? colors.card : 'transparent',
        boxShadow: selected ? chunky(3, colors.whiteShadow) : undefined,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.tight,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      {selected ? <Icon name="check" size={16} color={colors.primary} /> : null}
      <Text style={[type.chip, { color: selected ? colors.text : colors.inverse }]}>{district.short}</Text>
    </Pressable>
  );
}
