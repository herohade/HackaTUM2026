/** "—— or ——" between Log in and Continue with Google. */
import { Text, View } from 'react-native';

import { colors, space, type } from '@/theme/tokens';

export function OrDivider() {
  return (
    <View aria-hidden style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <View style={{ flex: 1, height: 2, backgroundColor: colors.track }} />
      <Text style={[type.caption, { fontFamily: type.chip.fontFamily, color: colors.muted }]}>or</Text>
      <View style={{ flex: 1, height: 2, backgroundColor: colors.track }} />
    </View>
  );
}
