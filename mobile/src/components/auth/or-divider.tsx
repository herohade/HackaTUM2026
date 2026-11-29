/** "—— or ——" between Log in and Continue with Google. */
import { Text, View } from 'react-native';

import { useT } from '@/features/i18n';
import { colors, space, type } from '@/theme/tokens';

export function OrDivider() {
  const t = useT();
  return (
    <View aria-hidden style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <View style={{ flex: 1, height: 2, backgroundColor: colors.track }} />
      <Text style={[type.caption, { fontFamily: type.chip.fontFamily, color: colors.muted }]}>{t('auth.or')}</Text>
      <View style={{ flex: 1, height: 2, backgroundColor: colors.track }} />
    </View>
  );
}
