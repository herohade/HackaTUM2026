/** A password input with the design's "Show" / "Hide" button inside it (Log in). */
import { useState, type ComponentProps } from 'react';
import { Pressable, Text } from 'react-native';

import { AuthField } from '@/components/auth/auth-field';
import { tap } from '@/components/tap';
import { colors, radius, space, type } from '@/theme/tokens';

const TOGGLE_WIDTH = 64;

type Props = Omit<ComponentProps<typeof AuthField>, 'secureTextEntry' | 'accessory' | 'accessoryWidth'>;

export function PasswordField(props: Props) {
  const [shown, setShown] = useState(false);
  return (
    <AuthField
      {...props}
      secureTextEntry={!shown}
      autoCapitalize="none"
      accessoryWidth={TOGGLE_WIDTH}
      accessory={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={shown ? 'Hide password' : 'Show password'}
          aria-pressed={shown}
          onPress={() => {
            tap();
            setShown((s) => !s);
          }}
          style={({ pressed }) => ({
            flex: 1,
            minWidth: TOGGLE_WIDTH - space.sm,
            paddingHorizontal: space.cozy,
            borderRadius: radius.sm,
            backgroundColor: colors.primarySoft,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.75 : 1,
          })}
        >
          <Text style={[type.caption, { fontFamily: type.chip.fontFamily, color: colors.primaryText }]}>{shown ? 'Hide' : 'Show'}</Text>
        </Pressable>
      }
    />
  );
}
