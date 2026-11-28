import { useEffect, type ReactNode } from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { SlideIn } from '@/components/motion';
import { colors, radius, space, type } from '@/theme/tokens';

/**
 * Info panels from the design:
 * - good: good news / reassurance ("Nobody loses anything", "Sendling scores").
 *   Pale teal like the design, but from `mintSoft`: `live*` means people here now.
 * - orange: heads-up ("The live map and match requests need a connection")
 * - primary: neutral info
 * - status: the dark top bar ("No connection. We'll keep trying.")
 */
export type BannerTone = 'good' | 'orange' | 'primary' | 'status';

const TONES: Record<BannerTone, { bg: string; fg: string; iconColor: string }> = {
  good: { bg: colors.mintSoft, fg: colors.tealDeep, iconColor: colors.tealDeep },
  orange: { bg: colors.orangeSoft, fg: colors.onOrangeSoft, iconColor: colors.amber },
  primary: { bg: colors.primarySoft, fg: colors.primaryText, iconColor: colors.primaryDeep },
  status: { bg: colors.text, fg: colors.inverse, iconColor: colors.orange },
};

type Props = {
  text: string;
  title?: string;
  tone?: BannerTone;
  icon?: IconName;
  /** Right side, e.g. "+3 district points". */
  trailing?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function Banner({ text, title, tone = 'good', icon, trailing, style }: Props) {
  const t = TONES[tone];
  const isStatus = tone === 'status';
  return (
    <View
      accessibilityRole={isStatus ? 'alert' : undefined}
      accessibilityLiveRegion={isStatus ? 'polite' : undefined}
      style={[
        {
          backgroundColor: t.bg,
          borderRadius: isStatus ? 0 : radius.lg,
          borderCurve: 'continuous',
          paddingVertical: space.md,
          paddingHorizontal: space.lg,
          minHeight: 48,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: isStatus ? 'center' : 'flex-start',
          gap: space.sm,
        },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={18} color={t.iconColor} /> : null}
      <View style={{ flexShrink: 1, flexGrow: isStatus ? 0 : 1, gap: space.xxs }}>
        {title ? <Text style={[type.label, { color: t.fg }]}>{title}</Text> : null}
        <Text style={[type.chip, { color: t.fg, fontFamily: title ? type.caption.fontFamily : type.chip.fontFamily }]}>{text}</Text>
      </View>
      {trailing}
    </View>
  );
}

type ToastProps = {
  message: string;
  /** Called after `duration` ms; the parent stops rendering the toast. */
  onHide: () => void;
  duration?: number;
  /** Extra distance from the bottom, e.g. above the tab bar. */
  bottom?: number;
};

/** Short confirmation at the bottom ("Reminder set"). Render it while you want it shown. */
export function Toast({ message, onHide, duration = 2500, bottom = 0 }: ToastProps) {
  const insets = useSafeAreaInsets();
  useEffect(() => {
    const id = setTimeout(onHide, duration);
    return () => clearTimeout(id);
  }, [onHide, duration]);
  return (
    <SlideIn
      distance={20}
      duration={300}
      style={{ position: 'absolute', left: space.gutter, right: space.gutter, bottom: bottom + insets.bottom + space.lg, alignItems: 'center' }}
    >
      <View
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={{ backgroundColor: colors.text, borderRadius: radius.pill, paddingVertical: space.md, paddingHorizontal: space.gutter }}
      >
        <Text style={[type.chip, { color: colors.inverse, textAlign: 'center' }]}>{message}</Text>
      </View>
    </SlideIn>
  );
}
