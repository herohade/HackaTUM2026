import { Text, View } from 'react-native';

import { requireAccount } from '@/components/auth/require-account';
import { Avatars } from '@/components/avatar';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { isPlaying, joinMatch, leaveMatch } from '@/features/community/store';
import type { Level, Match } from '@/features/community/types';
import { formatPast, formatWhen } from '@/features/courts/format';
import { type Key, useT } from '@/features/i18n';
import { ME_ID } from '@/features/profile/store';
import { colors, space, type } from '@/theme/tokens';

export const LEVEL_LABEL: Record<Level, Key> = { casual: 'level.casual', intermediate: 'level.intermediate', competitive: 'level.competitive' };

/**
 * One match as a compact row on the court page: when, what, level, host.
 * Upcoming rows have Join / Leave (Cancel for the host); past rows
 * ("Recent") just show who played.
 */
export function MatchRow({ match, past = false }: { match: Match; past?: boolean }) {
  const t = useT();
  const left = match.spots - match.players.length;
  const hosting = match.host.id === ME_ID;
  const spotsLine = left > 0 ? t('match.spotsOpen', { left, count: match.spots }) : t('match.full');
  const meta = [
    past ? t('match.played', { count: match.players.length }) : spotsLine,
    t(LEVEL_LABEL[match.level]),
    hosting ? t('match.yours') : t('match.by', { name: match.host.name }),
  ].join(' · ');

  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.cozy }}>
      <View style={{ flex: 1, gap: space.xxs }}>
        <Text style={[type.chip, { color: past ? colors.muted : colors.primaryText }]}>
          {past ? formatPast(match.startsAt) : formatWhen(match.startsAt)}
        </Text>
        <Text style={[type.subhead, { color: colors.text }]} numberOfLines={1}>
          {match.title}
        </Text>
        <Text style={[type.caption, { color: colors.muted, fontVariant: ['tabular-nums'] }]} numberOfLines={1}>
          {meta}
        </Text>
        {match.note && !past ? (
          <Text style={[type.caption, { color: colors.body }]} numberOfLines={2}>
            {match.note}
          </Text>
        ) : null}
      </View>
      {past ? <Avatars users={match.players} max={3} size={28} /> : <MatchAction match={match} hosting={hosting} full={left <= 0} />}
    </Card>
  );
}

function MatchAction({ match, hosting, full }: { match: Match; hosting: boolean; full: boolean }) {
  const t = useT();
  if (isPlaying(match)) {
    return (
      <Button
        label={hosting ? t('common.cancel') : t('homeSpot.leave')}
        variant={hosting ? 'danger' : 'outline'}
        size="sm"
        accessibilityLabel={hosting ? t('match.cancelA11y', { title: match.title }) : t('match.leaveA11y', { title: match.title })}
        onPress={() => leaveMatch(match.id)}
      />
    );
  }
  return <Button label={t('court.join')} size="sm" disabled={full} accessibilityLabel={t('match.joinA11y', { title: match.title })} onPress={() => join(match.id)} />;
}

/** Guests are asked to log in first; Leave and Cancel only show for players. */
function join(matchId: string) {
  if (requireAccount()) joinMatch(matchId);
}
