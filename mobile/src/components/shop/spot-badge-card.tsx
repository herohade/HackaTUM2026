import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import { OsmCredit } from '@/components/match-result-dispute/osm-credit';
import { useShownSpotBadges, type BadgeStatus, type ShownSpotBadge } from '@/components/shop/use-spot-badges';
import { type Key, type T, useT } from '@/features/i18n';
import { initialOf } from '@/features/profile/profile';
import { wearBadge } from '@/features/spot/store';
import { chunky, colors, radius, space, type } from '@/theme/tokens';

const BADGE = 46;

const STATUS_LABEL: Record<Exclude<BadgeStatus, 'locked'>, Key> = { wearing: 'shop.wearing', earned: 'shop.earned' };

/**
 * "Westpark badge: not for sale". Spot badges are earned together, never
 * bought (README "Community rewards, nothing gatekept"): a spot's weekly goal
 * in community points, the same numbers the spot page shows
 * (features/spot/goal.ts). Lists your home spot's badge and every spot you
 * earned one at; an earned badge you don't wear can be put on here.
 */
export function SpotBadgeCard() {
  const t = useT();
  const badges = useShownSpotBadges();
  return (
    <View style={{ gap: space.md }}>
      <View
        style={{
          borderRadius: radius.xl,
          borderCurve: 'continuous',
          backgroundColor: colors.primary,
          boxShadow: chunky(4, colors.primaryShadow),
          paddingVertical: space.md,
          paddingHorizontal: space.cozy,
          gap: space.md,
        }}
      >
        {badges.length === 0 ? (
          <BadgeInfo initial={t('shop.homeBadgeInitial')} title={t('shop.homeBadge')} text={t('shop.homeBadgeText')} />
        ) : (
          badges.map((b) => <BadgeRow key={b.courtId} badge={b} />)
        )}
      </View>
      {/* The titles name spots from court data. */}
      {badges.length > 0 ? <OsmCredit /> : null}
    </View>
  );
}

function BadgeRow({ badge }: { badge: ShownSpotBadge }) {
  const t = useT();
  const label = badge.status === 'locked' ? undefined : t(STATUS_LABEL[badge.status]);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <BadgeInfo initial={initialOf(badge.badge)} title={t('shop.spotBadge', { spot: badge.spot })} text={badgeText(t, badge)} status={label} />
      {badge.status === 'earned' ? (
        <Button
          label={t('shop.wearIt')}
          variant="white"
          size="sm"
          depth={3}
          accessibilityLabel={t('shop.wearSpotBadge', { spot: badge.spot })}
          onPress={() => wearBadge(badge.courtId)}
        />
      ) : null}
      {badge.status === 'wearing' ? <Text style={[type.chip, { color: colors.mint }]}>{label}</Text> : null}
    </View>
  );
}

/** The badge disc, its title and text, read out as one. */
function BadgeInfo({ initial, title, text, status }: { initial: string; title: string; text: string; status?: string }) {
  return (
    <View
      accessible
      accessibilityLabel={`${title}${status ? `, ${status}` : ''}. ${text}`}
      style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md }}
    >
      <View
        style={{
          width: BADGE,
          height: BADGE,
          borderRadius: BADGE / 2,
          borderWidth: 4,
          borderColor: colors.card,
          backgroundColor: colors.mint,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={[type.subhead, { fontSize: 18, color: colors.onTeal }]}>{initial}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[type.label, { color: colors.inverse }]}>{title}</Text>
        <Text style={[type.caption, { color: colors.onNightMuted }]}>{text}</Text>
      </View>
    </View>
  );
}

function badgeText(t: T, { status, goal, home }: ShownSpotBadge): string {
  const progress = t('shop.badgeProgress', { points: goal.points, goal: goal.goal });
  if (status === 'wearing') return t('shop.badgeWearing', { progress });
  if (status === 'earned' && home) return t('shop.badgeEarnedHome', { progress });
  if (status === 'earned') return t('shop.badgeEarned', { progress });
  return t('shop.badgeLocked', { progress });
}
