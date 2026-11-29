// "Spot wall" on the Home spot community page (design 14): the host's pinned note first (amber), then the
// newest posts and repair reports (white).
import { Text, View } from 'react-native';

import { timeAgo } from '@/features/home/home-feed';
import { useT } from '@/features/i18n';
import type { WallPost } from '@/features/spot/store';
import { colors, radius, shadow, space, type } from '@/theme/tokens';

/** Newest posts shown; the wall is a glance, not a feed. */
const SHOWN = 4;

export function SpotWall({ pinned, posts, now }: { pinned?: WallPost; posts: WallPost[]; now: number }) {
  const t = useT();
  return (
    <View style={{ gap: space.sm }}>
      <Text accessibilityRole="header" style={[type.section, { color: colors.text, fontSize: 18 }]}>
        {t('spot.wall')}
      </Text>
      {!pinned && posts.length === 0 ? (
        <Text style={[type.body, { color: colors.body }]}>{t('spot.wallEmpty')}</Text>
      ) : null}
      {pinned ? (
        <View style={{ borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: colors.orangeSoft, paddingVertical: space.md, paddingHorizontal: space.cozy, gap: space.xxs }}>
          <Text style={[type.tab, { color: colors.onOrangeSoft }]}>{t('spot.pinnedBy', { name: pinned.author.name })}</Text>
          <Text style={[type.label, { color: colors.text, fontFamily: type.caption.fontFamily, fontSize: 15 }]}>{pinned.text}</Text>
        </View>
      ) : null}
      {posts.slice(0, SHOWN).map((p) => (
        <View
          key={p.id}
          style={{ borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: colors.card, paddingVertical: space.md, paddingHorizontal: space.cozy, gap: space.xxs, boxShadow: shadow.card }}
        >
          <Text style={[type.tab, { color: colors.muted }]}>
            {p.author.name} · {timeAgo(p.at, now)}
            {p.kind === 'repair' ? ` · ${t('spot.repairReport')}` : ''}
          </Text>
          <Text style={[type.label, { color: colors.text, fontFamily: type.caption.fontFamily, fontSize: 15 }]}>{p.text}</Text>
          {p.kind === 'repair' ? (
            <Text style={[type.caption, { color: p.status === 'confirmed' ? colors.good : colors.amber }]}>
              {p.status === 'confirmed' ? t('spot.hostConfirmed') : t('spot.waitingForHost')}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}
