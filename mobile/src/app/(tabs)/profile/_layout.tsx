import { Stack } from 'expo-router';

import { useTokens } from '@/theme/tokens';

export default function ProfileLayout() {
  const t = useTokens();
  return (
    <Stack screenOptions={{ contentStyle: { backgroundColor: t.bg } }}>
      <Stack.Screen name="index" options={{ title: 'You', headerLargeTitle: true }} />
    </Stack>
  );
}
