import { Text, View } from 'react-native';

import { Icon } from '@/components/icon';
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

type BadgeProps = { amount: number };

/** Your coin balance: purple pill with a coin ("602"). */
export function CoinBadge({ amount }: BadgeProps) {
  const label = new Intl.NumberFormat('en-GB').format(amount);
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${label} coins`}
      style={{
        height: 36,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        paddingLeft: space.cozy,
        paddingRight: 5,
        borderRadius: radius.lg,
        backgroundColor: colors.primary,
      }}
    >
      <Text style={[type.label, { color: colors.inverse, fontVariant: ['tabular-nums'] }]}>{label}</Text>
      <Coin size={26} />
    </View>
  );
}
