import { Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { RankGap, YouTag } from '@/components/ranks-profile/rank-row';
import { ordinal } from '@/features/coins/ranks-board';
import { WINDOW_DAYS, type Standing } from '@/features/community/leaderboard';
import { ME_ID } from '@/features/profile/store';
import { chunky, colors, radius, space, type } from '@/theme/tokens';

const SHOWN = 5;

/** Top regulars of one court ("Regulars this month"), plus your own row if you're further down. */
export function Leaderboard({ standings }: { standings: Standing[] }) {
  if (standings.length === 0) {
    return (
      <Text style={[type.body, { color: colors.muted }]}>
        No visits in the last {WINDOW_DAYS} days. Check in here to take the top spot.
      </Text>
    );
  }
  const top = standings.slice(0, SHOWN);
  const me = standings.find((s) => s.user.id === ME_ID);
  const meBelow = me && !top.includes(me) ? me : undefined;

  return (
    <View accessibilityRole="list" style={{ gap: space.sm }}>
      {top.map((s) => (
        <RegularRow key={s.user.id} standing={s} />
      ))}
      {meBelow ? (
        <>
          <RankGap />
          <RegularRow standing={meBelow} />
        </>
      ) : null}
    </View>
  );
}

function visitsLine(s: Standing): string {
  const parts = [`${s.visits} ${s.visits === 1 ? 'visit' : 'visits'}`];
  if (s.matches > 0) parts.push(`${s.matches} ${s.matches === 1 ? 'match' : 'matches'}`);
  // Kid-friendly: the top person is the spot's regular, not its boss.
  if (s.rank === 1) parts.unshift('Regular of the spot');
  return parts.join(' · ');
}

function RegularRow({ standing: s }: { standing: Standing }) {
  const mine = s.user.id === ME_ID;
  const spoken = [ordinal(s.rank), s.user.name, `${s.points} points`, visitsLine(s)];
  if (mine) spoken.push('you');
  return (
    <View
      accessible
      accessibilityLabel={spoken.join(', ')}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        minHeight: 58,
        paddingVertical: space.sm,
        paddingHorizontal: space.cozy,
        borderRadius: radius.lg,
        borderCurve: 'continuous',
        backgroundColor: mine ? colors.primarySoft : colors.card,
        boxShadow: chunky(3, colors.line),
      }}
    >
      <Text style={[type.subhead, { width: 26, color: colors.muted, fontVariant: ['tabular-nums'] }]}>{s.rank}</Text>
      <View style={{ flex: 1, gap: space.xxs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.tight }}>
          <Text style={[type.label, { color: colors.text, flexShrink: 1 }]} numberOfLines={1}>
            {s.user.name}
          </Text>
          {s.rank === 1 ? <Icon name="crown" size={14} color={colors.orange} outlineColor={colors.amber} /> : null}
          {mine ? <YouTag /> : null}
        </View>
        <Text style={[type.caption, { color: colors.muted }]}>{visitsLine(s)}</Text>
      </View>
      <Text style={[type.label, { color: colors.text, fontVariant: ['tabular-nums'] }]}>{s.points}</Text>
    </View>
  );
}
