import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { Fredoka_700Bold } from '@expo-google-fonts/fredoka/700Bold';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { Nunito_900Black_Italic } from '@expo-google-fonts/nunito/900Black_Italic';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { Fragment, useEffect, useState } from 'react';
import { View } from 'react-native';

import { OfflineBanner, OfflineInsets } from '@/components/offline-banner';
import { useOpenArrivingRequests } from '@/components/use-arriving-requests';
import { useResumeGame } from '@/components/use-resume-game';
import { useQuestNotifications } from '@/features/coins/hooks';
import { useHomeSpotReminder } from '@/features/community/home-reminder';
import { restoreSession } from '@/features/auth/session';
import { registerCourts, seedDemoData, setMyName } from '@/features/community/store';
import { useCourts } from '@/features/courts/use-courts';
import { useLang } from '@/features/i18n';
import { watchConnection } from '@/features/network/welcome-reachability-probe';
import { onNotificationTap } from '@/features/notifications/notify';
import { isSignedIn } from '@/features/profile/profile';
import { useProfile } from '@/features/profile/store';
import { colors, fonts } from '@/theme/tokens';

// Keep the splash screen up until the fonts are ready (Expo SDK 58: call at module scope).
SplashScreen.preventAutoHideAsync();

/**
 * App-wide side effects: the saved session and with it the backend connection (or the demo seed without it),
 * court data into the community store, your profile name to your account,
 * courts opened from notifications, quests, your home spot's open hour
 * reminder, the connection check (iOS/Android), buddy requests that arrive
 * while you're on another screen, and the running game (or a score to
 * confirm) reopened after the app was killed mid-game.
 */
function CommunityBootstrap() {
  const { data } = useCourts();
  useEffect(() => {
    if (!data) return;
    registerCourts(data);
    seedDemoData(data); // no-op with the backend (EXPO_PUBLIC_API_URL set)
  }, [data]);
  // With the backend: logs back in with the saved session, which also starts the community data.
  useEffect(() => {
    restoreSession();
  }, []);
  useShareMyName();
  useEffect(() => onNotificationTap((id) => router.push({ pathname: '/court/[id]', params: { id } })), []);
  useEffect(() => watchConnection(), []);
  useQuestNotifications();
  useHomeSpotReminder();
  useOpenArrivingRequests();
  useResumeGame();
  return null;
}

/** Your profile name is the name other players see; with the backend it's saved to your account. */
function useShareMyName() {
  const profile = useProfile();
  const name = isSignedIn(profile) ? profile.name : null;
  useEffect(() => {
    if (name) setMyName(name);
  }, [name]);
}

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient());
  const [fontsLoaded, fontError] = useFonts({
    [fonts.heading]: Fredoka_600SemiBold,
    [fonts.headingBold]: Fredoka_700Bold,
    [fonts.body]: Nunito_600SemiBold,
    [fonts.bodyBold]: Nunito_700Bold,
    [fonts.bodyHeavy]: Nunito_800ExtraBold,
    [fonts.brand]: Nunito_900Black_Italic,
  });

  useEffect(() => {
    if (fontError) {
      // Development: shout. Production: carry on with system fonts rather than a stuck splash.
      if (__DEV__) console.error('Fonts failed to load, falling back to system fonts:', fontError);
      else console.warn('Fonts failed to load, falling back to system fonts');
    }
    if (fontsLoaded || fontError) SplashScreen.hide();
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <CommunityBootstrap />
      {/* The offline bar sits above the screens in the flow, so it never covers their first row. */}
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <OfflineBanner />
        <OfflineInsets>
          <AppStack />
        </OfflineInsets>
      </View>
    </QueryClientProvider>
  );
}

function AppStack() {
  const lang = useLang();
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}
      // Keyed by language: switching it (Profile → Language) remounts each screen's content, so text that
      // React Compiler memoised in the old language is built again. The routes stay, so you stay where you were.
      screenLayout={({ children }) => <Fragment key={lang}>{children}</Fragment>}
    >
      <Stack.Screen name='(tabs)' />
      <Stack.Screen name='intro' options={{ gestureEnabled: false, animation: 'fade', contentStyle: { backgroundColor: colors.night } }} />
      <Stack.Screen name='welcome' options={{ gestureEnabled: false, animation: 'fade', contentStyle: { backgroundColor: colors.night } }} />
      <Stack.Screen name='setup' />
      <Stack.Screen name='notifications' />
      <Stack.Screen name='profile' />
      <Stack.Screen name='matches' />
      {/*
        A full page, not a sheet: an expandable sheet fights with scrolling on Android.
        The page draws its own back button (ScreenHeader), like matches and profile,
        so it keeps the stack's default of no native header.
      */}
      <Stack.Screen name='court/[id]' />
      {/* Opened from the profile; it uses the native header for its title and to close. */}
      <Stack.Screen name='dev-settings' options={{ presentation: 'modal', headerShown: true, title: 'Developer settings' }} />
      <Stack.Screen name='request/[id]' options={{ contentStyle: { backgroundColor: colors.night } }} />
      <Stack.Screen name='game/[id]' options={{ contentStyle: { backgroundColor: colors.night } }} />
      <Stack.Screen name='result/[id]' />
      <Stack.Screen name='dispute/[id]' />
      <Stack.Screen name='nobody-here/[id]' options={{ contentStyle: { backgroundColor: colors.night } }} />
      <Stack.Screen
        name='location-off'
        options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }}
      />
      <Stack.Screen name='offline' />
      {/* "Log in to play": a card over the screen a guest tried to act on (components/auth/require-account.ts). */}
      <Stack.Screen
        name='account-needed'
        options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }}
      />
    </Stack>
  );
}
