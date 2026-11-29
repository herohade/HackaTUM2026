import type { ReactNode } from 'react';
import { Pressable, Text, View, type ViewStyle } from 'react-native';

import { tap } from '@/components/tap';
import { useT } from '@/features/i18n';
import { colors, radius, shadow, space, type } from '@/theme/tokens';

const UNREAD_DOT = 10;

type Props = {
  /** An IconTile or an Avatar; decorative. */
  leading: ReactNode;
  title: string;
  subtitle: string;
  /** Purple dot on the right; also read out. */
  unread?: boolean;
  /** Without it the row is plain text. */
  onPress?: () => void;
  accessibilityHint?: string;
};

/** White row with a chunky shadow: notifications in the feed, "Planned matches" on Home. */
export function ListRow({ leading, title, subtitle, unread = false, onPress, accessibilityHint }: Props) {
  const t = useT();
  const label = `${title}. ${subtitle}${unread ? `. ${t('feed.unread')}` : ''}`;
  const content = (
    <>
      {leading}
      <View style={{ flex: 1 }}>
        <Text style={[type.label, { color: colors.text }]}>{title}</Text>
        <Text style={[type.caption, { color: colors.muted }]}>{subtitle}</Text>
      </View>
      {unread ? (
        <View
          style={{ width: UNREAD_DOT, height: UNREAD_DOT, flexShrink: 0, borderRadius: UNREAD_DOT / 2, backgroundColor: colors.primary }}
        />
      ) : null}
    </>
  );

  if (!onPress) {
    return (
      <View accessible accessibilityLabel={label} style={rowStyle}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [rowStyle, { opacity: pressed ? 0.75 : 1 }]}
    >
      {content}
    </Pressable>
  );
}

const rowStyle: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: space.md,
  backgroundColor: colors.card,
  borderRadius: radius.lg,
  borderCurve: 'continuous',
  paddingVertical: space.md,
  paddingHorizontal: space.cozy,
  boxShadow: shadow.card,
};
