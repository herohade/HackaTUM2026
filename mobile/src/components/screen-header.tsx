import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { IconButton } from '@/components/icon-button';
import { useT } from '@/features/i18n';
import { colors, space, type } from '@/theme/tokens';

/** Goes back, or home when there's nothing to go back to (opened from a link or notification). */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

type BackProps = {
  /** Spoken name, from the design: "Back to map", "Back to home", "Back to result". */
  label?: string;
  onPress?: () => void;
  /** On purple screens. */
  night?: boolean;
};

export function BackButton({ label, onPress = goBack, night = false }: BackProps) {
  const t = useT();
  return <IconButton icon="back" accessibilityLabel={label ?? t('common.back')} onPress={onPress} variant={night ? 'night' : 'card'} />;
}

type Props = {
  title?: string;
  /** Small line under the title ("Westpark tables · best of 3"). */
  subtitle?: string;
  backLabel?: string;
  onBack?: () => void;
  night?: boolean;
  /** Right side: "Mark all read", a pill, a coin badge. */
  right?: ReactNode;
};

/** Back button, title and an optional action, as at the top of most design screens. */
export function ScreenHeader({ title, subtitle, backLabel, onBack, night = false, right }: Props) {
  const fg = night ? colors.inverse : colors.text;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 46 }}>
      <BackButton label={backLabel} onPress={onBack} night={night} />
      <View style={{ flex: 1 }}>
        {title ? (
          <Text accessibilityRole="header" style={[type.title, { color: fg, fontSize: 26 }]} numberOfLines={2}>
            {title}
          </Text>
        ) : null}
        {subtitle ? <Text style={[type.chip, { color: night ? colors.onNightMuted : colors.muted }]}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}
