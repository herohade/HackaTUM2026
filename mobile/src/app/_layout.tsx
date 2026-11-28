import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';

import { registerCourts, seedDemoData, startCommunity } from '@/features/community/store';
import { useCourts } from '@/features/courts/use-courts';
import { onNotificationTap } from '@/features/notifications/notify';
import { useTokens } from '@/theme/tokens';

/** Wires court data into the community store and opens courts from notifications. */
function CommunityBootstrap() {
  const { data } = useCourts();
  useEffect(() => {
    if (!data) return;
    registerCourts(data);
    seedDemoData(data); // no-op when Supabase is configured
  }, [data]);
  useEffect(() => {
    startCommunity();
  }, []);
  useEffect(() => onNotificationTap((id) => router.push({ pathname: '/court/[id]', params: { id } })), []);
  return null;
}

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient());
  const t = useTokens();

  return (
    <QueryClientProvider client={queryClient}>
      <CommunityBootstrap />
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
        <Stack.Screen name="dev-settings" options={{ presentation: 'modal', title: 'Developer settings' }} />
      </Stack>
    </QueryClientProvider>
  );
}
