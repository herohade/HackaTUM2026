import { Text, View } from 'react-native';

import { colors, radius, space, type } from '@/theme/tokens';

/** The purple "You" tag on your own row. */
export function YouTag() {
  return (
    <View
      aria-hidden
      style={{
        height: 26,
        paddingHorizontal: space.snug,
        borderRadius: radius.pill,
        backgroundColor: colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={[type.tab, { color: colors.inverse }]}>You</Text>
    </View>
  );
}

/** "···" between the top of the board and your own row further down. */
export function RankGap() {
  return (
    <Text aria-hidden style={[type.label, { color: colors.muted, textAlign: 'center' }]}>
      ···
    </Text>
  );
}
