import { router, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Banner } from '@/components/banner';
import { t, useT } from '@/features/i18n';
import { useOnline } from '@/features/network/use-online';
import { colors } from '@/theme/tokens';

const OFFLINE_ROUTE = '/offline';

/** While offline, every screen but /offline (which draws its own) has the bar above it. */
function useOfflineBarShown(): boolean {
  const online = useOnline();
  const pathname = usePathname();
  return !online && pathname !== OFFLINE_ROUTE;
}

/**
 * Mounted once by the root layout, above the screens: while offline, the dark
 * status bar of design "12 Offline"; tapping it opens /offline.
 */
export function OfflineBanner() {
  const online = useOnline();
  const shown = useOfflineBarShown();
  const pathname = usePathname();
  usePreloadOfflineScreen();
  useAnnounceConnection(online);

  if (!shown) return null;
  return (
    <>
      {/* Light clock and battery on the dark bar. Keyed by route so it's pushed after each new screen's own status bar style. */}
      <StatusBar key={pathname} style="light" />
      <OfflineStatusBar onPress={() => router.push(OFFLINE_ROUTE)} />
    </>
  );
}

/**
 * Wraps the screens below the bar. The bar already covers the top safe area,
 * so while it shows, screens get a top inset of 0 instead of leaving a second
 * gap. Always the same element, so going offline never remounts the screens.
 * (A native iOS modal covers the bar and still gets 0; only "Location is off"
 * reads the top inset there.)
 */
export function OfflineInsets({ children }: { children: ReactNode }) {
  const shown = useOfflineBarShown();
  const insets = useSafeAreaInsets();
  const value = useMemo(() => (shown ? { ...insets, top: 0 } : insets), [shown, insets]);
  return <SafeAreaInsetsContext.Provider value={value}>{children}</SafeAreaInsetsContext.Provider>;
}

/**
 * The dark "No connection" bar, reaching up under the system status bar.
 * With `onPress` it's a button (the app-wide banner); without, a status line.
 */
export function OfflineStatusBar({ onPress }: { onPress?: () => void }) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const bar = (
    <View style={{ paddingTop: insets.top, backgroundColor: colors.text }}>
      <Banner tone="status" icon="wifi-off" text={t('offline.banner')} />
    </View>
  );
  if (!onPress) return bar;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('offline.banner')}
      accessibilityHint={t('offline.bannerHint')}
      onPress={onPress}
    >
      {bar}
    </Pressable>
  );
}

/**
 * On web (and in development) each route's code is downloaded on its first
 * visit, which fails once the connection is gone: tapping the bar crashed with
 * "Failed to fetch". Load the offline screen's code while still online; the
 * bundle loader caches it by path, so the router reuses it.
 */
function usePreloadOfflineScreen() {
  useEffect(() => {
    import('@/app/offline').catch((e) => console.warn('Could not preload the offline screen:', e));
  }, []);
}

/** Screen readers hear when the connection drops and when it comes back. */
function useAnnounceConnection(online: boolean) {
  const previous = useRef(online);
  useEffect(() => {
    if (previous.current === online) return;
    previous.current = online;
    AccessibilityInfo.announceForAccessibility(online ? t('offline.backOnline') : t('offline.banner'));
  }, [online]);
}
