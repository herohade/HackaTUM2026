import { Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Wobble } from '@/components/motion';
import type { User } from '@/features/community/types';
import type { Sides } from '@/features/games/match-result';
import { t } from '@/features/i18n';
import { chunky, colors, fonts, radius, space, type } from '@/theme/tokens';

type Props = {
  user: User;
  /** "You" or the other player's name. */
  who: string;
  /** The entry from the entering player's own side. */
  sides: Sides;
  /** Who that entry says won: "You won", "Lena won". */
  verdict: string;
  /** The two cards rock in opposite directions (cpTilt / cpTilt2). */
  tilt: 'left' | 'right';
};

const TILT_DEGREES = 5;
const TILT_MS = 2400;

/** One player's entry on "Scores do not match": "You entered 2 : 1, You won". */
export function EntryCard({ user, who, sides, verdict, tilt }: Props) {
  const spoken = t('dispute.entered', { who, mine: sides.mine, theirs: sides.theirs, verdict });
  return (
    <Wobble degrees={tilt === 'left' ? TILT_DEGREES : -TILT_DEGREES} duration={TILT_MS} style={{ flex: 1 }}>
      <View
        accessible
        accessibilityLabel={spoken}
        style={{
          borderRadius: radius.card,
          borderCurve: 'continuous',
          backgroundColor: colors.card,
          paddingVertical: space.lg,
          paddingHorizontal: space.snug,
          boxShadow: chunky(5, colors.line),
          alignItems: 'center',
          gap: space.tight,
        }}
      >
        <Avatar name={user.name} id={user.id} size={46} />
        <Text style={[type.caption, { fontFamily: fonts.bodyHeavy, color: colors.muted }]}>{who} entered</Text>
        <Text style={[type.display, { color: colors.text, fontVariant: ['tabular-nums'] }]}>
          {sides.mine} : {sides.theirs}
        </Text>
        <Text style={[type.caption, { fontFamily: fonts.bodyHeavy, color: colors.text }]}>{verdict}</Text>
      </View>
    </Wobble>
  );
}

const NOT_EQUAL = 44;

/** The orange "≠" between the two cards. Decorative. */
export function NotEqual() {
  return (
    <View
      aria-hidden
      style={{
        width: NOT_EQUAL,
        height: NOT_EQUAL,
        borderRadius: NOT_EQUAL / 2,
        backgroundColor: colors.orange,
        boxShadow: chunky(4, colors.orangeShadow),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={[type.heading, { fontFamily: fonts.headingBold, color: colors.text }]}>≠</Text>
    </View>
  );
}
