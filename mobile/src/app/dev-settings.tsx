import { ScrollView, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Section } from '@/components/ui';
import { ME, serverAccountId, useCommunity } from '@/features/community/store';
import { FLAGS, resetFlags, setFlag, useFlags, type Flag } from '@/features/flags/flags';
import { space, type, useTokens } from '@/theme/tokens';

/** Developer settings: feature flags and connection info. Opened from Profile (App → Developer settings). */
export default function DevSettingsScreen() {
  const t = useTokens();
  const flags = useFlags();
  const { backend } = useCommunity();
  const insets = useSafeAreaInsets();
  // iOS already adds the bottom inset through contentInsetAdjustmentBehavior.
  const bottomInset = process.env.EXPO_OS === 'ios' ? 0 : insets.bottom;

  return (
    // Bottom padding keeps "Reset to defaults" and the last card above Android's navigation bar.
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: space.lg, paddingBottom: space.lg + bottomInset, gap: space.xxl }}
    >
      <Section title="Features">
        {(Object.keys(FLAGS) as Flag[]).map((flag) => (
          <Card key={flag} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[type.label, { color: t.text }]}>{FLAGS[flag].label}</Text>
              <Text style={[type.small, { color: t.muted }]}>{FLAGS[flag].description}</Text>
            </View>
            <Switch
              value={flags[flag]}
              onValueChange={(on) => setFlag(flag, on)}
              accessibilityLabel={FLAGS[flag].label}
            />
          </Card>
        ))}
        <Button label="Reset to defaults" variant="quiet" onPress={resetFlags} />
      </Section>

      <Section title="Connection">
        <Card>
          <Info label="Backend" value={process.env.EXPO_PUBLIC_API_URL || 'none (demo mode)'} />
          <Info label="Status" value={backend} />
          <Info label="Your account" value={`${ME.name} (${serverAccountId() ?? 'no server account'})`} />
        </Card>
      </Section>
    </ScrollView>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  const t = useTokens();
  return (
    <View style={{ gap: 2 }}>
      <Text style={[type.small, { color: t.muted }]}>{label}</Text>
      <Text selectable style={[type.body, { color: t.text }]}>
        {value}
      </Text>
    </View>
  );
}
