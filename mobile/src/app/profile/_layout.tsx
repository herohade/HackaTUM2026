import { Stack } from 'expo-router';

import { colors } from '@/theme/tokens';

/** The profile draws its own header (back button and "Profile"), as in the design. */
export default function ProfileLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="edit" />
      <Stack.Screen name="delete" />
    </Stack>
  );
}
