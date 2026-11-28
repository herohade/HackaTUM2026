import { Text, View } from 'react-native';

import { Empty } from '@/components/ui';
import { WINDOW_DAYS, type Standing } from '@/features/community/leaderboard';
import { ME } from '@/features/community/store';
import { radius, space, type, useTokens } from '@/theme/tokens';

const SHOWN = 5;

/** Top regulars of one court, plus your own row if you're further down. */
export function Leaderboard({ standings }: { standings: Standing[] }) {
  const t = useTokens();
  if (standings.length === 0) {
    return <Empty text={`No visits in the last ${WINDOW_DAYS} days. Check in here to take the top spot.`} />;
  }
  const top = standings.slice(0, SHOWN);
  const me = standings.find((s) => s.user.id === ME.id);
  const rows = me && !top.includes(me) ? [...top, me] : top;

  return (
    <View style={{ backgroundColor: t.card, borderRadius: radius.lg, borderCurve: 'continuous', paddingVertical: space.sm }}>
      {rows.map((s, i) => {
        const mine = s.user.id === ME.id;
        const gap = i === SHOWN && me && !top.includes(me);
        return (
          <View
            key={s.user.id}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.md,
              paddingVertical: space.sm + 2,
              paddingHorizontal: space.lg,
              backgroundColor: mine ? t.bg : 'transparent',
              borderTopWidth: gap ? 1 : 0,
              borderTopColor: t.line,
            }}
          >
            <Text style={[type.label, { color: t.muted, width: 28, fontVariant: ['tabular-nums'] }]}>{s.rank}</Text>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[type.label, { color: t.text }]}>
                {mine ? 'You' : s.user.name}
                {s.rank === 1 ? '  👑' : ''}
              </Text>
              <Text style={[type.small, { color: t.muted }]}>
                {s.rank === 1 ? 'Regular of the spot, ' : ''}
                {s.visits} {s.visits === 1 ? 'visit' : 'visits'}
                {s.matches > 0 ? `, ${s.matches} ${s.matches === 1 ? 'match' : 'matches'}` : ''}
              </Text>
            </View>
            <Text style={[type.heading, { color: t.text, fontVariant: ['tabular-nums'] }]}>{s.points}</Text>
          </View>
        );
      })}
    </View>
  );
}
