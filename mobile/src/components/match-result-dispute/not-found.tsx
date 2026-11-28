import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { colors, space, type } from '@/theme/tokens';

type Props = {
  tone: 'light' | 'night';
  title: string;
  text: string;
  backLabel: string;
  onBack: () => void;
};

/**
 * A request or game id that isn't in the store: an old notification, or the
 * app restarted (TODO(backend): state is in memory until there is a server).
 */
export function NotFound({ tone, title, text, backLabel, onBack }: Props) {
  const night = tone === 'night';
  return (
    <Screen tone={tone}>
      <ScreenHeader night={night} backLabel={backLabel} onBack={onBack} />
      <View style={{ gap: space.tight }}>
        <Text accessibilityRole="header" style={[type.title, { color: night ? colors.inverse : colors.text }]}>
          {title}
        </Text>
        <Text style={[type.body, { color: night ? colors.onNightMuted : colors.body }]}>{text}</Text>
      </View>
      <Button label={backLabel} variant={night ? 'white' : 'primary'} size="lg" onPress={onBack} style={{ marginTop: 'auto' }} />
    </Screen>
  );
}
