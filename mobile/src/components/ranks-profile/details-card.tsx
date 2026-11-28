import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { tap } from '@/components/tap';
import { chunky, colors, radius, space, type } from '@/theme/tokens';

/** White card of label / value rows ("Your details", "Your spots"). */
export function DetailsCard({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        backgroundColor: colors.card,
        borderRadius: radius.xl,
        borderCurve: 'continuous',
        boxShadow: chunky(4, colors.line),
        overflow: 'hidden',
      }}
    >
      {children}
    </View>
  );
}

type RowProps = {
  label: string;
  value?: string;
  /** Leave out for a row that only shows something (e.g. "Language", while English is the only one). */
  onPress?: () => void;
  accessibilityHint?: string;
  /** The last row has no divider under it. */
  last?: boolean;
  /** Something before the value, e.g. a live dot. */
  leading?: ReactNode;
};

/** "Home spot · Westpark tables": label on the left, value on the right. */
export function DetailRow({ label, value, onPress, accessibilityHint, last = false, leading }: RowProps) {
  const style = {
    minHeight: 50,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    borderBottomWidth: last ? 0 : 2,
    borderBottomColor: colors.divider,
  } as const;
  const content = (
    <>
      <Text style={[type.label, { color: colors.text, flexShrink: 1 }]} numberOfLines={2}>
        {label}
      </Text>
      {value ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.tight, flexShrink: 1 }}>
          {leading}
          <Text style={[type.label, { color: colors.muted, textAlign: 'right', flexShrink: 1 }]} numberOfLines={1}>
            {value}
          </Text>
        </View>
      ) : null}
    </>
  );
  const spoken = value ? `${label}, ${value}` : label;

  if (!onPress) {
    return (
      <View accessible accessibilityLabel={spoken} style={style}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityHint={accessibilityHint}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [style, { backgroundColor: pressed ? colors.primarySoft : 'transparent' }]}
    >
      {content}
    </Pressable>
  );
}

/** Small uppercase heading over a card ("Your details", "Settings"). */
export function GroupTitle({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" style={[type.eyebrow, { color: colors.muted }]}>
      {children}
    </Text>
  );
}
