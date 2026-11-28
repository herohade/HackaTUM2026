/**
 * Small shared pieces, plus re-exports so existing `@/components/ui` imports
 * keep working. New code can import from the component files directly.
 */
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button as DesignButton, type ButtonVariant } from '@/components/button';
import { tap } from '@/components/tap';
import { colors, radius, space, type } from '@/theme/tokens';

export { Avatar, Avatars } from '@/components/avatar';
export { Card } from '@/components/card';
export { Chip } from '@/components/chip';
export { tap } from '@/components/tap';

type ButtonProps = Omit<ComponentProps<typeof DesignButton>, 'variant'> & {
  /** 'quiet' is the name from before the redesign, still used by court photos and Developer settings; it looks like 'outline'. */
  variant?: ButtonVariant | 'quiet';
};

/** The design's Button (components/button.tsx). */
export function Button({ variant, ...props }: ButtonProps) {
  return <DesignButton {...props} variant={variant === 'quiet' ? 'outline' : variant} />;
}

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md }}>
        <Text accessibilityRole="header" style={[type.section, { color: colors.text, flexShrink: 1 }]}>
          {title}
        </Text>
        {action}
      </View>
      {children}
    </View>
  );
}

/** Empty states point to the next action instead of just saying "nothing here". */
export function Empty({ text }: { text: string }) {
  return <Text style={[type.body, { color: colors.muted }]}>{text}</Text>;
}

/** Round −/+ button for number pickers. */
export function Stepper({ label, onPress, accessibilityLabel }: { label: string; onPress: () => void; accessibilityLabel?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: radius.sm,
        backgroundColor: colors.primarySoft,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <Text style={[type.heading, { color: colors.primaryText }]}>{label}</Text>
    </Pressable>
  );
}
