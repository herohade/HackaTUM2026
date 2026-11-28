import type { ReactNode } from 'react';
import { Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { colors, radius, space, type } from '@/theme/tokens';

/**
 * Static tags from the design:
 * - live: "4 here now" (people at the court; nothing else)
 * - primarySoft: "Held by Sendling"
 * - orangeSoft: "+10 coins for check-in"
 * - night: tags on purple screens ("Table tennis", "Best of 3")
 * - primaryDeep: tiles inside a purple card ("Showed up +10")
 * - coralSoft: warnings
 */
export type PillTone = 'live' | 'primarySoft' | 'orangeSoft' | 'night' | 'primaryDeep' | 'coralSoft';

const TONES: Record<PillTone, { bg: string; fg: string }> = {
  live: { bg: colors.liveSoft, fg: colors.onLiveSoft },
  primarySoft: { bg: colors.primarySoft, fg: colors.primaryText },
  orangeSoft: { bg: colors.orangeSoft, fg: colors.onOrangeSoft },
  night: { bg: colors.nightRaised, fg: colors.inverse },
  primaryDeep: { bg: colors.primaryDeep, fg: colors.inverse },
  coralSoft: { bg: colors.coralSoft, fg: colors.danger },
};

type Props = {
  label: string;
  tone?: PillTone;
  /** Before the label, e.g. a LiveDot. */
  leading?: ReactNode;
  /** After the label, pushed to the end, e.g. "+10". */
  trailing?: string;
  /** Fully round ends instead of the 12 pt corners. */
  round?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Where a design screen sets a bigger label than the 13 pt default (14 pt in screen headers). */
  labelStyle?: StyleProp<TextStyle>;
};

export function Pill({ label, tone = 'primarySoft', leading, trailing, round = false, style, labelStyle }: Props) {
  const t = TONES[tone];
  return (
    <View
      style={[
        {
          minHeight: 32,
          paddingHorizontal: space.md,
          borderRadius: round ? radius.pill : radius.xs,
          borderCurve: 'continuous',
          backgroundColor: t.bg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: trailing ? 'space-between' : 'center',
          gap: space.sm,
        },
        style,
      ]}
    >
      {leading}
      <Text textBreakStrategy="simple" style={[type.caption, { color: t.fg, fontFamily: type.chip.fontFamily }, labelStyle]}>{label}</Text>
      {trailing ? <Text textBreakStrategy="simple" style={[type.caption, { color: t.fg, fontFamily: type.chip.fontFamily }, labelStyle]}>{trailing}</Text> : null}
    </View>
  );
}
