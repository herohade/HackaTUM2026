/**
 * Sign up's age and terms checkbox. The privacy notice is a link when the build
 * knows its address (EXPO_PUBLIC_PRIVACY_URL, e.g. the web demo's privacy.html).
 * TODO(auth): the terms don't exist yet (the design links them to "#"), so they're bold text.
 */
import { Linking, Pressable, Text, View, type GestureResponderEvent } from 'react-native';

import { Icon } from '@/components/icon';
import { tap } from '@/components/tap';
import { useT } from '@/features/i18n';
import { colors, fonts, radius, space, touch, type } from '@/theme/tokens';

const BOX = 24;
const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL || null;

/** Opens the notice without also ticking the box around the link. */
function openPrivacy(e: GestureResponderEvent) {
  e.stopPropagation();
  if (PRIVACY_URL) Linking.openURL(PRIVACY_URL).catch((error) => console.warn(error));
}

type Props = { checked: boolean; onChange: (checked: boolean) => void; problem?: string };

function boxBorder(checked: boolean, hasProblem: boolean): string {
  if (checked) return colors.primary;
  if (hasProblem) return colors.coral;
  return colors.outline;
}

export function ConsentCheck({ checked, onChange, problem }: Props) {
  const t = useT();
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
          {t('consent.before')}
          <Text style={{ fontFamily: fonts.bodyHeavy, color: colors.text }}>{t('consent.terms')}</Text>
          {t('consent.middle')}
          {PRIVACY_URL ? (
            <Text
              accessibilityRole="link"
              onPress={openPrivacy}
              style={{ fontFamily: fonts.bodyHeavy, color: colors.text, textDecorationLine: 'underline' }}
            >
              {t('consent.privacy')}
            </Text>
          ) : (
            <Text style={{ fontFamily: fonts.bodyHeavy, color: colors.text }}>{t('consent.privacy')}</Text>
          )}
          {t('consent.after')}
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
