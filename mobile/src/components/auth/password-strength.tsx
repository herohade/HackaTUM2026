/** Sign up's 3-segment strength bar and rule list under the password. */
import { Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { PASSWORD_RULES, passwordRulesMet } from '@/features/auth/validation';
import { useT } from '@/features/i18n';
import { colors, radius, space, type } from '@/theme/tokens';

const SEGMENT_HEIGHT = 8;
const DOT = 18;

/** All rules met: teal. Two: orange. Fewer: coral. */
function barColor(score: number): string {
  if (score === PASSWORD_RULES.length) return colors.teal;
  if (score === PASSWORD_RULES.length - 1) return colors.orange;
  return colors.coral;
}

export function PasswordStrength({ password }: { password: string }) {
  const t = useT();
  const met = passwordRulesMet(password);
  const score = PASSWORD_RULES.filter(({ rule }) => met[rule]).length;
  const fill = barColor(score);
  return (
    <View style={{ gap: space.sm }}>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={t('password.strength')}
        accessibilityValue={{ min: 0, max: PASSWORD_RULES.length, now: score }}
        style={{ flexDirection: 'row', gap: space.tight, marginTop: space.xxs }}
      >
        {PASSWORD_RULES.map(({ rule }, i) => (
          <View key={rule} style={{ flex: 1, height: SEGMENT_HEIGHT, borderRadius: radius.pill, backgroundColor: i < score ? fill : colors.track }} />
        ))}
      </View>
      <View style={{ gap: space.xs }}>
        {PASSWORD_RULES.map(({ rule, label }) => (
          <View
            key={rule}
            accessible
            accessibilityLabel={`${label}: ${met[rule] ? t('password.done') : t('password.notYet')}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}
          >
            <View
              style={{
                width: DOT,
                height: DOT,
                borderRadius: DOT / 2,
                backgroundColor: met[rule] ? colors.teal : colors.outline,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="check" size={11} color={colors.inverse} strokeWidth={4} />
            </View>
            <Text style={[type.chip, { fontFamily: type.caption.fontFamily, color: met[rule] ? colors.good : colors.body }]}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
