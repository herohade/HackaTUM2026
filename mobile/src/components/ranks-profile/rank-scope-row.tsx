import { Pressable, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { YouTag } from '@/components/ranks-profile/rank-row';
import { DressedAvatar } from '@/components/shop/dressed-avatar';
import { tap } from '@/components/tap';
import { ordinal } from '@/features/coins/ranks-board';
import { useT } from '@/features/i18n';
import type { ScopeRow } from '@/features/points/ranks-view';
import { chunky, colors, radius, space, type } from '@/theme/tokens';

const AVATAR = 36;

type Props = {
  row: ScopeRow;
  /** "you", "your home spot", "your district". */
  mineNoun: string;
  /** "My spot" rows are people: your own row wears your shop items. */
  people: boolean;
  /** Spots open their page; people and districts aren't tappable. */
  onPress?: () => void;
};

/** One place: rank, initial, name with "14 buddies · 5 spots", your tag, points. */
export function RankScopeRow({ row, mineNoun, people, onPress }: Props) {
  const t = useT();
  const label = [ordinal(row.rank), row.name, row.meta, t('ranks.pointsA11y', { points: row.points }), row.mine ? mineNoun : undefined].filter(Boolean).join(', ');
  const content = (
    <>
      <Text style={[type.subhead, { width: 26, color: colors.muted, fontVariant: ['tabular-nums'] }]}>{row.rank}</Text>
      {people && row.mine ? <DressedAvatar name={row.name} size={AVATAR - 6} /> : <Avatar name={row.name} id={row.id} size={AVATAR} />}
      <View style={{ flex: 1 }}>
        <Text style={[type.label, { color: colors.text }]} numberOfLines={1}>
          {row.name}
        </Text>
        <Text style={[type.tab, { fontFamily: type.caption.fontFamily, color: colors.muted }]} numberOfLines={1}>
          {row.meta}
        </Text>
      </View>
      {row.mine ? <YouTag /> : null}
      <Text style={[type.label, { color: colors.text, fontVariant: ['tabular-nums'] }]}>{row.points}</Text>
    </>
  );
  const style = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.snug,
    minHeight: 60,
    paddingVertical: space.sm,
    paddingHorizontal: space.cozy,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: row.mine ? colors.primarySoft : colors.card,
    boxShadow: chunky(3, colors.line),
  } as const;

  if (!onPress) {
    return (
      <View accessible accessibilityLabel={label} style={style}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={t('profile.opensSpot')}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [style, { opacity: pressed ? 0.8 : 1 }]}
    >
      {content}
    </Pressable>
  );
}
