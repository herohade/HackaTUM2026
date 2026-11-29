/**
 * The profile's "App" group: where your activity goes (demo mode or the
 * server, and whether it's reachable) and the way into Developer settings
 * (feature flags such as court photos, connection info).
 */
import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { DetailRow, DetailsCard, GroupTitle } from '@/components/ranks-profile/details-card';
import { useCommunity, type BackendStatus } from '@/features/community/store';
import { type Key, useT } from '@/features/i18n';
import { colors, space, type } from '@/theme/tokens';

const CONNECTION: Record<BackendStatus, { label: Key; explained: Key }> = {
  off: { label: 'server.off', explained: 'server.offExplained' },
  'signed-out': { label: 'server.signedOut', explained: 'server.signedOutExplained' },
  connecting: { label: 'server.connecting', explained: 'server.connectingExplained' },
  online: { label: 'server.online', explained: 'server.onlineExplained' },
  error: { label: 'server.error', explained: 'server.errorExplained' },
};

export function AppInfo() {
  const t = useT();
  const { backend } = useCommunity();
  const connection = CONNECTION[backend];
  return (
    <View style={{ gap: space.sm }}>
      <GroupTitle>{t('server.app')}</GroupTitle>
      <DetailsCard>
        <DetailRow label={t('server.label')} value={t(connection.label)} />
        <DetailRow
          label={t('server.devSettings')}
          onPress={() => router.push('/dev-settings')}
          accessibilityHint={t('server.devSettingsHint')}
          last
        />
      </DetailsCard>
      <Text selectable style={[type.caption, { color: backend === 'error' ? colors.danger : colors.muted }]}>
        {t(connection.explained)}
      </Text>
    </View>
  );
}
