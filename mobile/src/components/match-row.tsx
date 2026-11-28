import { Text, View } from 'react-native';

import { Avatars, Button } from '@/components/ui';
import { isPlaying, joinMatch, leaveMatch, ME } from '@/features/community/store';
import type { Match } from '@/features/community/types';
import { formatPast, formatWhen } from '@/features/courts/format';
import { radius, space, type, useTokens } from '@/theme/tokens';

/**
 * One match as a compact row: when, what, who. Upcoming rows have a
 * Join/Leave button; past rows ("recent matches") just show who played.
 */
export function MatchRow({ match, past = false }: { match: Match; past?: boolean }) {
  const t = useTokens();
  const left = match.spots - match.players.length;
  const playing = isPlaying(match);
  const hosting = match.host.id === ME.id;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        backgroundColor: t.card,
        borderRadius: radius.md,
        borderCurve: 'continuous',
        padding: space.md,
        opacity: past ? 0.85 : 1,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[type.small, { color: t.muted, fontWeight: '700' }]}>
          {past ? formatPast(match.startsAt) : formatWhen(match.startsAt)}
        </Text>
        <Text style={[type.label, { color: t.text }]} numberOfLines={1}>
          {match.title}
        </Text>
        <Text style={[type.small, { color: t.muted, fontVariant: ['tabular-nums'] }]} numberOfLines={1}>
          {[
            past ? `${match.players.length} played` : left > 0 ? `${left} of ${match.spots} spots open` : 'Full',
            match.level,
            hosting ? 'your match' : `by ${match.host.name}`,
          ].join(', ')}
        </Text>
        {match.note && !past ? (
          <Text style={[type.small, { color: t.text }]} numberOfLines={2}>
            {match.note}
          </Text>
        ) : null}
      </View>
      {past ? (
        <Avatars users={match.players} max={3} />
      ) : playing ? (
        <Button
          label={hosting ? 'Cancel' : 'Leave'}
          variant="danger"
          style={{ paddingVertical: 8, paddingHorizontal: space.lg }}
          onPress={() => leaveMatch(match.id)}
        />
      ) : (
        <Button
          label="Join"
          disabled={left <= 0}
          style={{ paddingVertical: 8, paddingHorizontal: space.lg }}
          onPress={() => joinMatch(match.id)}
        />
      )}
    </View>
  );
}
