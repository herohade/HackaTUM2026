import type { TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, Text, View, type ViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { LiveDot } from '@/components/live-dot';
import { tap } from '@/components/tap';
import { useIsGuest } from '@/features/auth/session';
import { t } from '@/features/i18n';
import { colors, radius, shadow, space, type } from '@/theme/tokens';

/** Height of the bar above the bottom safe area. */
export const TAB_BAR_HEIGHT = 78;

/**
 * The bar floats over tab screens (the map shows behind its rounded corners); pad content by this much.
 * Guests see the map without the bar, so for them it's only the safe area.
 */
export function useTabBarInset(): number {
  const bottom = useSafeAreaInsets().bottom;
  return useIsGuest() ? bottom : TAB_BAR_HEIGHT + bottom;
}

/** The white bottom bar with rounded top corners. Used as `<TabList asChild>` in the tabs layout. */
export function TabBar({ children, style, ...rest }: ViewProps) {
  const insets = useSafeAreaInsets();
  return (
    <View
      {...rest}
      accessibilityRole="tablist"
      style={[
        style,
        {
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: TAB_BAR_HEIGHT + insets.bottom,
          paddingBottom: insets.bottom,
          paddingHorizontal: space.lg,
          backgroundColor: colors.card,
          borderTopLeftRadius: radius.panel,
          borderTopRightRadius: radius.panel,
          boxShadow: shadow.tabBar,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-around',
        },
      ]}
    >
      {children}
    </View>
  );
}

type TabButtonProps = TabTriggerSlotProps & {
  icon: IconName;
  label: string;
  /** Live dot on the icon, e.g. while you're checked in somewhere. */
  live?: boolean;
};

/**
 * One tab: icon over label; the current tab gets the pale purple pill.
 * `ref` isn't forwarded: expo-router types it as `Ref<View>` (the component
 * type), which RN 0.88's host ref type rejects, and the trigger works through
 * `onPress` / `isFocused` without it.
 */
export function TabButton({
  icon,
  label,
  live = false,
  isFocused = false,
  onPress,
  ref: _ref,
  children: _children,
  style: _style,
  ...rest
}: TabButtonProps) {
  const color = isFocused ? colors.primaryDeep : colors.muted;
  return (
    <Pressable
      {...rest}
      accessibilityRole="tab"
      accessibilityLabel={live ? t('tabs.checkedIn', { label }) : label}
      // aria-selected so react-native-web (which ignores accessibilityState) marks the current tab too.
      aria-selected={isFocused}
      onPress={(e) => {
        tap();
        onPress?.(e);
      }}
      style={{
        width: 76,
        height: 56,
        borderRadius: radius.lg,
        borderCurve: 'continuous',
        backgroundColor: isFocused ? colors.primarySoft : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 3,
      }}
    >
      <View>
        <Icon name={icon} size={24} color={color} />
        {live ? (
          <View style={{ position: 'absolute', right: -4, top: -2 }}>
            <LiveDot size={8} still />
          </View>
        ) : null}
      </View>
      <Text style={[type.tab, { color }]}>{label}</Text>
    </Pressable>
  );
}
