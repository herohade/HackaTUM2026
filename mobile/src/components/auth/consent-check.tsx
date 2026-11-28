/**
 * Sign up's age and terms checkbox. TODO(auth): the terms and the privacy
 * notice don't exist yet (the design links them to "#"), so they're bold text, not links.
 */
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { tap } from '@/components/tap';
import { colors, fonts, radius, space, touch, type } from '@/theme/tokens';

const BOX = 24;

type Props = { checked: boolean; onChange: (checked: boolean) => void; problem?: string };

function boxBorder(checked: boolean, hasProblem: boolean): string {
  if (checked) return colors.primary;
  if (hasProblem) return colors.coral;
  return colors.outline;
}

export function ConsentCheck({ checked, onChange, problem }: Props) {
  return (
    <View style={{ gap: space.xs }}>
      <Pressable
        accessibilityRole="checkbox"
        aria-checked={checked}
        onPress={() => {
          tap();
          onChange(!checked);
        }}
        style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md, minHeight: touch }}
      >
        <View
          style={{
            width: BOX,
            height: BOX,
            marginTop: space.xxs,
            borderRadius: radius.xs / 2,
            borderWidth: 2,
            borderColor: boxBorder(checked, !!problem),
            backgroundColor: checked ? colors.primary : colors.card,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {checked ? <Icon name="check" size={16} color={colors.inverse} strokeWidth={3.5} /> : null}
        </View>
        <Text style={[type.chip, { flex: 1, fontFamily: fonts.bodyBold, color: colors.body }]}>
          I&apos;m 16 or older, or a parent said yes. I accept the <Text style={{ fontFamily: fonts.bodyHeavy, color: colors.text }}>terms</Text> and
          the <Text style={{ fontFamily: fonts.bodyHeavy, color: colors.text }}>privacy notice</Text>.
        </Text>
      </Pressable>
      {problem ? (
        <Text accessibilityLiveRegion="polite" style={[type.caption, { color: colors.danger }]}>
          {problem}
        </Text>
      ) : null}
    </View>
  );
}
