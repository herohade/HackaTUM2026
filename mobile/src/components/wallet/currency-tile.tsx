import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Float } from '@/components/motion';
import { tap } from '@/components/tap';
import { chunky, colors, insetShade, radius, space, type } from '@/theme/tokens';

/**
 * The two currencies side by side (Wallet, and the result with a regular buddy):
 * - coins: orange, yours to spend
 * - points: purple, shared with your spot and district
 * - points-none: white and muted, a game that added no community points
 */
export type CurrencyTone = 'coins' | 'points' | 'points-none';

const LOOKS: Record<CurrencyTone, { bg: string; shadow: string; fg: string; soft: string }> = {
  coins: { bg: colors.orange, shadow: colors.orangeShadow, fg: colors.text, soft: colors.text },
  points: { bg: colors.primary, shadow: colors.primaryShadow, fg: colors.inverse, soft: colors.onNightMuted },
  'points-none': { bg: colors.card, shadow: colors.line, fg: colors.muted, soft: colors.body },
};

type Props = {
  tone: CurrencyTone;
  label: string;
  /** "637" or "+20". */
  value: string;
  note: string;
  /** Spoken instead of label, value and note read one by one. */
  accessibilityLabel: string;
  /** The coin or star in the corner (Wallet only). */
  emblem?: boolean;
  children?: ReactNode;
};

export function CurrencyTile({ tone, label, value, note, accessibilityLabel, emblem = false, children }: Props) {
  const look = LOOKS[tone];
  return (
    <View
      style={{
        flex: 1,
        borderRadius: radius.card,
        borderCurve: 'continuous',
        backgroundColor: look.bg,
        boxShadow: chunky(5, look.shadow),
        padding: space.cozy,
        gap: space.xs,
      }}
    >
      <View accessible accessibilityLabel={accessibilityLabel} style={{ gap: space.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 28 }}>
          <Text style={[type.eyebrow, { color: tone === 'points' ? colors.onNightMuted : look.fg }]}>{label}</Text>
          {emblem ? <Emblem tone={tone} /> : null}
        </View>
        <Text style={[type.coins, { color: look.fg, fontVariant: ['tabular-nums'] }]}>{value}</Text>
        <Text style={[type.caption, { fontFamily: type.chip.fontFamily, color: look.soft }]}>{note}</Text>
      </View>
      {children}
    </View>
  );
}

function Emblem({ tone }: { tone: CurrencyTone }) {
  return (
    <Float distance={5} duration={3000}>
      {tone === 'coins' ? <PaleCoin /> : <Icon name="star" size={28} color={colors.mint} />}
    </Float>
  );
}

const PALE_COIN = 28;

/** The design's lighter coin, so it shows on the orange tile. */
function PaleCoin() {
  return (
    <View
      aria-hidden
      style={{
        width: PALE_COIN,
        height: PALE_COIN,
        borderRadius: PALE_COIN / 2,
        backgroundColor: colors.orangeLight,
        boxShadow: insetShade(-3, -4, colors.orangeDeep),
      }}
    />
  );
}

type ButtonProps = { label: string; onPress: () => void; dark?: boolean; accessibilityHint?: string };

/** The 44 pt button inside a tile: dark on the orange tile, white on the purple one. */
export function TileButton({ label, onPress, dark = false, accessibilityHint }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({
        marginTop: space.tight,
        minHeight: 44,
        borderRadius: radius.sm,
        borderCurve: 'continuous',
        backgroundColor: dark ? colors.text : colors.card,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: space.sm,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Text style={[type.chip, { color: dark ? colors.inverse : colors.text, textAlign: 'center' }]}>{label}</Text>
    </Pressable>
  );
}
