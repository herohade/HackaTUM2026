import { View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { colors, radius } from '@/theme/tokens';

const TILE_SIZE = 44;

/** Soft square behind an icon, as in the quest and notification rows. */
export type TileTone = 'mint' | 'primary' | 'orange' | 'coral';

const TONES: Record<TileTone, { bg: string; fg: string }> = {
  mint: { bg: colors.mintSoft, fg: colors.tealDeep },
  primary: { bg: colors.primarySoft, fg: colors.primaryDeep },
  orange: { bg: colors.orangeSoft, fg: colors.amber },
  coral: { bg: colors.coralSoft, fg: colors.danger },
};

/** Decorative: the row next to it carries the words. */
export function IconTile({ icon, tone }: { icon: IconName; tone: TileTone }) {
  const t = TONES[tone];
  return (
    <View
      aria-hidden
      style={{
        width: TILE_SIZE,
        height: TILE_SIZE,
        flexShrink: 0,
        borderRadius: radius.sm,
        borderCurve: 'continuous',
        backgroundColor: t.bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={icon} size={22} color={t.fg} />
    </View>
  );
}
