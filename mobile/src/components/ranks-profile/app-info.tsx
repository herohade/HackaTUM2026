/**
 * The profile's "App" group: where your activity goes (demo mode or the
 * server, and whether it's reachable) and the way into Developer settings
 * (feature flags such as court photos, connection info).
 */
import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { DetailRow, DetailsCard, GroupTitle } from '@/components/ranks-profile/details-card';
import { useCommunity, type BackendStatus } from '@/features/community/store';
import { colors, space, type } from '@/theme/tokens';

const CONNECTION: Record<BackendStatus, { label: string; explained: string }> = {
  off: { label: 'Demo mode', explained: 'Activity is made up and stays on this phone.' },
  'signed-out': { label: 'Not logged in', explained: 'Log in to share check-ins, matches, votes and photos.' },
  connecting: { label: 'Connecting…', explained: 'Connecting to the server.' },
  online: { label: 'Online', explained: 'Check-ins, matches, votes and photos are shared with everyone.' },
  error: { label: 'Offline', explained: "Can't reach the server. Changes stay on this phone for now." },
};

export function AppInfo() {
  const { backend } = useCommunity();
  const connection = CONNECTION[backend];
  return (
    <View style={{ gap: space.sm }}>
      <GroupTitle>App</GroupTitle>
      <DetailsCard>
        <DetailRow label="Server" value={connection.label} />
        <DetailRow
          label="Developer settings"
          onPress={() => router.push('/dev-settings')}
          accessibilityHint="Feature flags and connection info"
          last
        />
      </DetailsCard>
      <Text selectable style={[type.caption, { color: backend === 'error' ? colors.danger : colors.muted }]}>
        {connection.explained}
      </Text>
    </View>
  );
}
