import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, Text, View, type ViewStyle } from 'react-native';

import { ME } from '@/features/community/store';
import type { User } from '@/features/community/types';
import { radius, space, type, useTokens } from '@/theme/tokens';

export function tap() {
  if (process.env.EXPO_OS !== 'web') Haptics.selectionAsync().catch(() => {});
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'live' | 'quiet' | 'danger';
  disabled?: boolean;
  style?: ViewStyle;
};

export function Button({ label, onPress, variant = 'primary', disabled, style }: ButtonProps) {
  const t = useTokens();
  const bg = { primary: t.primary, live: t.live, quiet: 'transparent', danger: 'transparent' }[variant];
  const fg = { primary: t.inverse, live: t.onLive, quiet: t.text, danger: t.danger }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          borderRadius: radius.pill,
          borderCurve: 'continuous',
          paddingVertical: 14,
          paddingHorizontal: space.xl,
          alignItems: 'center',
          opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
          borderWidth: variant === 'quiet' || variant === 'danger' ? 1 : 0,
          borderColor: variant === 'danger' ? t.danger : t.line,
        },
        style,
      ]}
    >
      <Text style={[type.label, { color: fg, fontSize: 16 }]}>{label}</Text>
    </Pressable>
  );
}

type ChipProps = { label: string; selected?: boolean; onPress: () => void; color?: string };

export function Chip({ label, selected, onPress, color }: ChipProps) {
  const t = useTokens();
  const accent = color ?? t.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({
        backgroundColor: selected ? accent : t.card,
        borderColor: selected ? accent : t.line,
        borderWidth: 1,
        borderRadius: radius.pill,
        paddingVertical: 8,
        paddingHorizontal: 14,
        opacity: pressed ? 0.75 : 1,
        boxShadow: '0 1px 3px rgba(20, 24, 28, 0.08)',
      })}
    >
      <Text style={[type.label, { color: selected ? '#FFFFFF' : t.text }]}>{label}</Text>
    </Pressable>
  );
}

/** Overlapping initials, e.g. the people at a court right now. */
export function Avatars({ users, max = 5 }: { users: User[]; max?: number }) {
  const t = useTokens();
  const shown = users.slice(0, max);
  const rest = users.length - shown.length;
  return (
    <View style={{ flexDirection: 'row' }}>
      {shown.map((u, i) => (
        <View
          key={u.id}
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            marginLeft: i === 0 ? 0 : -10,
            backgroundColor: u.id === ME.id ? t.live : t.line,
            borderWidth: 2,
            borderColor: t.card,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={[type.small, { color: u.id === ME.id ? t.onLive : t.text, fontWeight: '700' }]}>
            {u.name.slice(0, 1)}
          </Text>
        </View>
      ))}
      {rest > 0 && <Text style={[type.small, { color: t.muted, alignSelf: 'center', marginLeft: space.sm }]}>+{rest}</Text>}
    </View>
  );
}

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  const t = useTokens();
  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={[type.heading, { color: t.text }]}>{title}</Text>
        {action}
      </View>
      {children}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const t = useTokens();
  return (
    <View
      style={[
        {
          backgroundColor: t.card,
          borderRadius: radius.md,
          borderCurve: 'continuous',
          padding: space.lg,
          gap: space.sm,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Empty states point to the next action instead of just saying "nothing here". */
export function Empty({ text }: { text: string }) {
  const t = useTokens();
  return <Text style={[type.body, { color: t.muted }]}>{text}</Text>;
}

export function Stepper({ label, onPress }: { label: string; onPress: () => void }) {
  const t = useTokens();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tap();
        onPress();
      }}
      style={{
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: t.card,
        borderWidth: 1,
        borderColor: t.line,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={[type.heading, { color: t.text }]}>{label}</Text>
    </Pressable>
  );
}
