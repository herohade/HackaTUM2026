import { Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { numberFormat, useT } from '@/features/i18n';
import { colors, insetShade, radius, space, type } from '@/theme/tokens';

type CoinProps = {
  size?: number;
  /** The star on the coin; small coins in a stack leave it out. */
  star?: boolean;
  /** Ring around the coin, e.g. to separate coins in a stack. */
  ringColor?: string;
};

/** An orange coin with a shaded rim. Decorative. */
export function Coin({ size = 26, star = true, ringColor }: CoinProps) {
  const shade = Math.max(2, Math.round(size / 9));
  return (
    <View
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.orange,
        boxShadow: insetShade(-shade, -(shade + 1), colors.orangeDeep),
        borderWidth: ringColor ? 3 : 0,
        borderColor: ringColor,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {star ? <Icon name="star" size={size / 2} color={colors.coinStar} /> : null}
    </View>
  );
}

type BadgeSize = 'md' | 'lg';

/** md: rows and sheets. lg: Home's header pill (design "10 Home"), as tall as the bell beside it. */
const BADGE_SIZES: Record<BadgeSize, { height: number; radius: number; paddingLeft: number; paddingRight: number }> = {
  md: { height: 36, radius: radius.lg, paddingLeft: space.cozy, paddingRight: 5 },
  lg: { height: 44, radius: radius.xxl, paddingLeft: space.lg, paddingRight: 9 },
};

type BadgeProps = { amount: number; size?: BadgeSize };

/** Your coin balance: purple pill with a coin ("602"). */
export function CoinBadge({ amount, size = 'md' }: BadgeProps) {
  const t = useT();
  const label = numberFormat().format(amount);
  const dims = BADGE_SIZES[size];
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={t('shop.price', { count: amount })}
      style={{
        height: dims.height,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        paddingLeft: dims.paddingLeft,
        paddingRight: dims.paddingRight,
        borderRadius: dims.radius,
        backgroundColor: colors.primary,
      }}
    >
      <Text style={[type.label, { color: colors.inverse, fontVariant: ['tabular-nums'] }]}>{label}</Text>
      <Coin size={26} />
    </View>
  );
}
