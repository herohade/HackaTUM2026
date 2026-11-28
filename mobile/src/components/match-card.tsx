import { Text, View } from 'react-native';

import { Avatars, Button, Card } from '@/components/ui';
import { isPlaying, joinMatch, leaveMatch, ME } from '@/features/community/store';
import type { Match } from '@/features/community/types';
import { formatWhen } from '@/features/courts/format';
import { SPORTS } from '@/features/courts/sports';
import { space, type, useTokens } from '@/theme/tokens';

const LEVEL_LABEL = { casual: 'Casual', intermediate: 'Intermediate', competitive: 'Competitive' } as const;

export function MatchCard({ match, courtName }: { match: Match; courtName?: string }) {
  const t = useTokens();
  const sport = SPORTS[match.sport];
  const left = match.spots - match.players.length;
  const playing = isPlaying(match);
  const hosting = match.host.id === ME.id;

  return (
    <Card style={{ borderLeftWidth: 4, borderLeftColor: sport.color }}>
      <Text style={[type.small, { color: sport.color, fontWeight: '700' }]}>
        {sport.emoji} {formatWhen(match.startsAt)}
      </Text>
      <Text style={[type.heading, { color: t.text }]}>{match.title}</Text>
      <Text style={[type.small, { color: t.muted }]}>
        {[courtName, LEVEL_LABEL[match.level], `hosted by ${hosting ? 'you' : match.host.name}`].filter(Boolean).join(', ')}
      </Text>
      {match.note ? <Text style={[type.body, { color: t.text }]}>{match.note}</Text> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.sm }}>
        <View style={{ gap: space.xs }}>
          <Avatars users={match.players} />
          <Text style={[type.small, { color: t.muted, fontVariant: ['tabular-nums'] }]}>
            {left > 0 ? `${left} of ${match.spots} spots open` : 'Full'}
          </Text>
        </View>
        {playing ? (
          <Button label={hosting ? 'Cancel' : 'Leave'} variant="danger" onPress={() => leaveMatch(match.id)} />
        ) : (
          <Button label="Join" disabled={left <= 0} onPress={() => joinMatch(match.id)} />
        )}
      </View>
    </Card>
  );
}
