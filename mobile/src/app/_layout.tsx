import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';

import { seedDemoData } from '@/features/community/store';
import { useCourts } from '@/features/courts/use-courts';
import { useTokens } from '@/theme/tokens';

function DemoSeeder() {
  const { data } = useCourts();
  useEffect(() => {
    if (data) seedDemoData(data);
  }, [data]);
  return null;
}

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient());
  const t = useTokens();

  return (
    <QueryClientProvider client={queryClient}>
      <DemoSeeder />
      <Stack screenOptions={{ contentStyle: { backgroundColor: t.bg } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="court/[id]"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: [0.6, 1],
            sheetGrabberVisible: true,
            sheetCornerRadius: 24,
            headerShown: false,
            contentStyle: { backgroundColor: t.bg },
          }}
        />
        <Stack.Screen name="new-match" options={{ presentation: 'modal', title: 'New match' }} />
      </Stack>
    </QueryClientProvider>
  );
}
