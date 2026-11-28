import { Stack } from 'expo-router';

import { colors } from '@/theme/tokens';

/** The list draws its own header (back button and title), like the design's other pushed screens. */
export default function MatchesLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="index" />
    </Stack>
  );
}
