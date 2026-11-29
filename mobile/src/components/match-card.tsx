import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { requireAccount } from '@/components/auth/require-account';
import { Avatars } from '@/components/avatar';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { LEVEL_LABEL } from '@/components/match-row';
import { Pill } from '@/components/pill';
import { isPlaying, joinMatch, leaveMatch } from '@/features/community/store';
import type { Match } from '@/features/community/types';
import { formatWhen } from '@/features/courts/format';
import { sportLabel, useT } from '@/features/i18n';
import { ME_ID } from '@/features/profile/store';
import { colors, space, type } from '@/theme/tokens';


type Props = {
  match: Match;
  courtName?: string;
  /** Makes the top of the card open the court (the matches list); the court sheet itself leaves it out. */
  onOpenCourt?: () => void;
};

/** A scheduled match: sport and time, title, who's in, and Join / Leave. */
export function MatchCard({ match, courtName, onOpenCourt }: Props) {
  const t = useT();
  const left = match.spots - match.players.length;
  const playing = isPlaying(match);
  const hosting = match.host.id === ME_ID;
  const when = formatWhen(match.startsAt);
  const meta = [courtName, t(LEVEL_LABEL[match.level]), hosting ? t('match.hostedByYou') : t('match.hostedBy', { name: match.host.name })].filter(Boolean).join(' · ');

  return (
    <Card>
      <CourtLink onPress={onOpenCourt} label={`${match.title}, ${when}${courtName ? `, ${courtName}` : ''}. ${t('match.openCourt')}`}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
          <Pill tone="primarySoft" label={sportLabel(match.sport)} />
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
            {left > 0 ? t('match.spotsOpen', { left, count: match.spots }) : t('match.full')}
          </Text>
        </View>
        <MatchAction match={match} playing={playing} hosting={hosting} full={left <= 0} />
      </View>
    </Card>
  );
}

function MatchAction({ match, playing, hosting, full }: { match: Match; playing: boolean; hosting: boolean; full: boolean }) {
  const t = useT();
  if (hosting) {
    return (
      <Button label={t('common.cancel')} variant="danger" size="sm" accessibilityLabel={t('match.cancelA11y', { title: match.title })} onPress={() => leaveMatch(match.id)} />
    );
  }
  if (playing) {
    return <Button label={t('homeSpot.leave')} variant="outline" size="sm" accessibilityLabel={t('match.leaveA11y', { title: match.title })} onPress={() => leaveMatch(match.id)} />;
  }
  return <Button label={t('court.join')} size="sm" disabled={full} accessibilityLabel={t('match.joinA11y', { title: match.title })} onPress={() => join(match.id)} />;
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
