import { Stack } from 'expo-router';

import { useTokens } from '@/theme/tokens';

export default function MatchesLayout() {
  const t = useTokens();
  return (
    <Stack screenOptions={{ contentStyle: { backgroundColor: t.bg } }}>
      <Stack.Screen name="index" options={{ title: 'Matches', headerLargeTitle: true }} />
    </Stack>
  );
}
