import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { chunky, colors, radius, space } from '@/theme/tokens';

/**
 * Card surfaces from the design:
 * - white: on light screens, chunky lavender shadow
 * - primary: the purple feature card ("Your home spot", "You earned")
 * - night: raised panel on purple screens ("Accept before time runs out")
 * - mint: the success panel ("You're on!")
 * The card sets surface only; text colours are the screen's choice.
 */
export type CardTone = 'white' | 'primary' | 'night' | 'mint';
/** flat: no shadow. low: rows and small cards. high: big cards. */
export type CardElevation = 'flat' | 'low' | 'high';

const TONES: Record<CardTone, { bg: string; shadow?: string }> = {
  white: { bg: colors.card, shadow: colors.line },
  primary: { bg: colors.primary, shadow: colors.primaryShadow },
  night: { bg: colors.nightRaised },
  mint: { bg: colors.mint },
};

const DEPTH: Record<CardElevation, number> = { flat: 0, low: 3, high: 5 };

type Props = {
  children: ReactNode;
  tone?: CardTone;
  elevation?: CardElevation;
  style?: StyleProp<ViewStyle>;
};

export function Card({ children, tone = 'white', elevation = 'low', style }: Props) {
  const t = TONES[tone];
  const depth = tone === 'primary' && elevation !== 'flat' ? 6 : DEPTH[elevation];
  return (
    <View
      style={[
        {
          backgroundColor: t.bg,
          borderRadius: radius.xxl,
          borderCurve: 'continuous',
          padding: space.lg,
          gap: space.md,
          boxShadow: t.shadow && depth > 0 ? chunky(depth, t.shadow) : undefined,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
