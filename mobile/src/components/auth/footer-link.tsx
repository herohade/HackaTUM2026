/** "New here? Create an account" / "Already playing? Log in" under the sign-in forms. */
import { Pressable, Text, View } from 'react-native';

import { tap } from '@/components/tap';
import { colors, fonts, space, touch, type } from '@/theme/tokens';

type Props = { prompt: string; label: string; onPress: () => void };

export function FooterLink({ prompt, label, onPress }: Props) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: space.xs }}>
      <Text style={[type.label, { fontFamily: fonts.bodyBold, color: colors.body }]}>{prompt}</Text>
      <Pressable
        accessibilityRole="link"
        onPress={() => {
          tap();
          onPress();
        }}
        style={{ minHeight: touch, justifyContent: 'center' }}
      >
        {({ pressed }) => (
          <Text style={[type.label, { color: pressed ? colors.text : colors.primaryDeep, textDecorationLine: 'underline' }]}>{label}</Text>
        )}
      </Pressable>
    </View>
  );
}
