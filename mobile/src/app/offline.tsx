/**
 * Design "12 Offline" (Offline.dc.html). Opened from the app-wide "No
 * connection" bar. Lists what you did since the connection dropped and goes
 * back by itself once the phone is online again.
 */
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Toast } from '@/components/banner';
import { Button } from '@/components/button';
import { OsmCredit } from '@/components/match-result-dispute/osm-credit';
import { OfflineStatusBar } from '@/components/offline-banner';
import { MAX_CONTENT_WIDTH, Screen } from '@/components/screen';
import { goBack } from '@/components/screen-header';
import { OfflineCloud } from '@/components/welcome-offline/offline-cloud';
import { OutboxRow } from '@/components/welcome-offline/outbox-row';
import { TextLink } from '@/components/welcome-offline/text-link';
import { useCommunity } from '@/features/community/store';
import { useGames } from '@/features/games/store';
import { useOfflineSince, useOnline } from '@/features/network/use-online';
import { offlineOutbox } from '@/features/network/welcome-outbox';
import { checkConnectionNow } from '@/features/network/welcome-reachability-probe';
import { ME_ID } from '@/features/profile/store';
import { colors, fonts, radius, space, type } from '@/theme/tokens';

function useOutbox() {
  const { checkIns } = useCommunity();
  const games = useGames();
  const since = useOfflineSince();
  return useMemo(() => offlineOutbox(since, checkIns, games, ME_ID), [since, checkIns, games]);
}

export default function OfflineScreen() {
  const online = useOnline();
  const outbox = useOutbox();
  const insets = useSafeAreaInsets();
  const [checking, setChecking] = useState(false);
  const [stillOffline, setStillOffline] = useState(false);

  // Nothing to show once the connection is back: return to what you were doing.
  useEffect(() => {
    if (online) goBack();
  }, [online]);

  async function tryAgain() {
    setChecking(true);
    const back = await checkConnectionNow();
    setChecking(false);
    if (!back) setStillOffline(true);
  }

  const showsCourts = outbox.some((item) => item.kind === 'check-in');

  return (
    <Screen padded={false} contentStyle={{ gap: 0 }}>
      <StatusBar style="light" />
      <OfflineStatusBar />
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          flexGrow: 1,
          width: '100%',
          maxWidth: MAX_CONTENT_WIDTH,
          alignSelf: 'center',
          paddingTop: space.gutter,
          paddingHorizontal: space.gutter,
          paddingBottom: space.xl + insets.bottom,
          gap: space.lg,
        }}
      >
        <OfflineCloud />

        <View style={{ gap: space.tight }}>
          <Text accessibilityRole="header" style={[type.title, { color: colors.text, textAlign: 'center' }]}>
            {"You're offline, keep playing"}
          </Text>
          <Text style={[type.body, { color: colors.body, textAlign: 'center' }]}>
            {outbox.length > 0
              ? "Everything below is saved on this phone and will be sent as soon as you're back online."
              : "Anything you do now is saved on this phone and will be sent as soon as you're back online."}
          </Text>
        </View>

        {outbox.length > 0 ? (
          <View style={{ gap: space.snug }}>
            {outbox.map((item) => (
              <OutboxRow key={item.key} item={item} />
            ))}
            {showsCourts ? (
              <OsmCredit />
            ) : null}
          </View>
        ) : null}

        <View
          style={{
            borderRadius: radius.lg,
            borderCurve: 'continuous',
            backgroundColor: colors.orangeSoft,
            paddingVertical: space.md,
            paddingHorizontal: space.lg,
          }}
        >
          <Text style={[type.chip, { fontFamily: fonts.bodyBold, color: colors.onOrangeSoft }]}>
            The live map and match requests need a connection. Coins show up after sending.
          </Text>
        </View>

        <View style={{ marginTop: 'auto', gap: space.snug }}>
          <Button label={checking ? 'Checking…' : 'Try again now'} size="lg" disabled={checking} onPress={tryAgain} />
          <TextLink tone="light" label="Back to home" onPress={() => router.dismissTo('/')} />
        </View>
      </ScrollView>
      {stillOffline ? <Toast message="Still no connection. We'll keep trying." onHide={() => setStillOffline(false)} /> : null}
    </Screen>
  );
}
