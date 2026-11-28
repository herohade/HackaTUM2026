import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { requireAccount } from '@/components/auth/require-account';
import { Avatars } from '@/components/avatar';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Pill } from '@/components/pill';
import { isPlaying, joinMatch, leaveMatch } from '@/features/community/store';
import type { Match } from '@/features/community/types';
import { formatWhen } from '@/features/courts/format';
import { SPORTS } from '@/features/courts/sports';
import { ME_ID } from '@/features/profile/store';
import { colors, space, type } from '@/theme/tokens';

const LEVEL_LABEL = { casual: 'Casual', intermediate: 'Intermediate', competitive: 'Competitive' } as const;

type Props = {
  match: Match;
  courtName?: string;
  /** Makes the top of the card open the court (the matches list); the court sheet itself leaves it out. */
  onOpenCourt?: () => void;
};

/** A scheduled match: sport and time, title, who's in, and Join / Leave. */
export function MatchCard({ match, courtName, onOpenCourt }: Props) {
  const left = match.spots - match.players.length;
  const playing = isPlaying(match);
  const hosting = match.host.id === ME_ID;
  const when = formatWhen(match.startsAt);
  const meta = [courtName, LEVEL_LABEL[match.level], `hosted by ${hosting ? 'you' : match.host.name}`].filter(Boolean).join(' · ');

  return (
    <Card>
      <CourtLink onPress={onOpenCourt} label={`${match.title}, ${when}${courtName ? `, ${courtName}` : ''}. Open the court`}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
          <Pill tone="primarySoft" label={SPORTS[match.sport].label} />
          <Text style={[type.chip, { color: colors.primaryText, flexShrink: 1, textAlign: 'right' }]}>{when}</Text>
        </View>
        <Text style={[type.section, { color: colors.text }]}>{match.title}</Text>
        <Text style={[type.caption, { color: colors.muted }]}>{meta}</Text>
      </CourtLink>
      {match.note ? <Text style={[type.body, { color: colors.body }]}>{match.note}</Text> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
        <View style={{ gap: space.xs, flexShrink: 1 }}>
          <Avatars users={match.players} size={32} />
          <Text style={[type.caption, { color: colors.muted, fontVariant: ['tabular-nums'] }]}>
            {left > 0 ? `${left} of ${match.spots} spots open` : 'Full'}
          </Text>
        </View>
        <MatchAction match={match} playing={playing} hosting={hosting} full={left <= 0} />
      </View>
    </Card>
  );
}

function MatchAction({ match, playing, hosting, full }: { match: Match; playing: boolean; hosting: boolean; full: boolean }) {
  if (hosting) {
    return (
      <Button label="Cancel" variant="danger" size="sm" accessibilityLabel={`Cancel ${match.title}`} onPress={() => leaveMatch(match.id)} />
    );
  }
  if (playing) {
    return <Button label="Leave" variant="outline" size="sm" accessibilityLabel={`Leave ${match.title}`} onPress={() => leaveMatch(match.id)} />;
  }
  return <Button label="Join" size="sm" disabled={full} accessibilityLabel={`Join ${match.title}`} onPress={() => join(match.id)} />;
}

/** Guests are asked to log in first; Leave and Cancel only show for players. */
function join(matchId: string) {
  if (requireAccount()) joinMatch(matchId);
}

/**
 * Only the top of the card opens the court, so Join / Leave stay separate
 * buttons for screen readers (a pressable card would swallow them on iOS).
 */
function CourtLink({ onPress, label, children }: { onPress?: () => void; label: string; children: ReactNode }) {
  const column = { gap: space.tight } as const;
  if (!onPress) return <View style={column}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [column, { opacity: pressed ? 0.7 : 1 }]}
    >
      {children}
    </Pressable>
  );
}
