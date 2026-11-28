import { Text, View } from 'react-native';

import { requireAccount } from '@/components/auth/require-account';
import { Avatars } from '@/components/avatar';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { isPlaying, joinMatch, leaveMatch } from '@/features/community/store';
import type { Level, Match } from '@/features/community/types';
import { formatPast, formatWhen } from '@/features/courts/format';
import { ME_ID } from '@/features/profile/store';
import { colors, space, type } from '@/theme/tokens';

export const LEVEL_LABEL: Record<Level, string> = { casual: 'Casual', intermediate: 'Intermediate', competitive: 'Competitive' };

/**
 * One match as a compact row on the court page: when, what, level, host.
 * Upcoming rows have Join / Leave (Cancel for the host); past rows
 * ("Recent") just show who played.
 */
export function MatchRow({ match, past = false }: { match: Match; past?: boolean }) {
  const left = match.spots - match.players.length;
  const hosting = match.host.id === ME_ID;
  const spotsLine = left > 0 ? `${left} of ${match.spots} spots open` : 'Full';
  const meta = [
    past ? `${match.players.length} played` : spotsLine,
    LEVEL_LABEL[match.level],
    hosting ? 'your match' : `by ${match.host.name}`,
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
  if (isPlaying(match)) {
    return (
      <Button
        label={hosting ? 'Cancel' : 'Leave'}
        variant={hosting ? 'danger' : 'outline'}
        size="sm"
        accessibilityLabel={`${hosting ? 'Cancel' : 'Leave'} ${match.title}`}
        onPress={() => leaveMatch(match.id)}
      />
    );
  }
  return <Button label="Join" size="sm" disabled={full} accessibilityLabel={`Join ${match.title}`} onPress={() => join(match.id)} />;
}

/** Guests are asked to log in first; Leave and Cancel only show for players. */
function join(matchId: string) {
  if (requireAccount()) joinMatch(matchId);
}
