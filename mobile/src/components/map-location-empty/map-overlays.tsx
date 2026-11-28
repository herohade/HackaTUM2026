/**
 * Small floating pieces at the bottom of the map when no spot is selected
 * (the design shows only the selected-spot state): the busiest-spot shortcut,
 * a buddy request that came in, and "nothing matches".
 */
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { LiveDot } from '@/components/live-dot';
import { tap } from '@/components/tap';
import { useNow } from '@/features/community/store';
import { spotName } from '@/features/courts/format';
import { playingNowLabel } from '@/features/courts/map-spots';
import { useCourt } from '@/features/courts/use-courts';
import { timeLeft } from '@/features/games/requests';
import { usePendingRequests } from '@/features/games/store';
import { useSettings } from '@/features/profile/store';
import { colors, radius, shadow, space, touch, type } from '@/theme/tokens';

/** "13 people playing now": jumps to the busiest spot. */
export function PlayingNowPill({ people, onPress }: { people: number; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Shows the busiest spot"
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({
        alignSelf: 'center',
        minHeight: touch,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        paddingHorizontal: space.lg,
        borderRadius: radius.pill,
        backgroundColor: colors.liveSoft,
        boxShadow: shadow.float,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <LiveDot />
      <Text style={[type.chip, { color: colors.onLiveSoft, fontVariant: ['tabular-nums'] }]}>{playingNowLabel(people)}</Text>
    </Pressable>
  );
}

/**
 * A buddy request waiting for you. It expires in seconds, so it shows over the
 * map instead of only in Notifications. Hidden with "Match requests" off.
 */
export function RequestNudge() {
  const pending = usePendingRequests();
  const { requests: requestsWanted } = useSettings();
  const now = useNow(1000);
  const request = pending[0];
  const court = useCourt(request?.courtId);
  if (!request || !requestsWanted) return null;
  const seconds = Math.ceil(timeLeft(request, now).seconds);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${request.from.name} wants to play${court ? ` at ${spotName(court)}` : ''}. ${seconds} seconds left to answer.`}
      onPress={() => {
        tap();
        router.push({ pathname: '/request/[id]', params: { id: request.id } });
      }}
      style={({ pressed }) => ({
        minHeight: touch + space.lg,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingHorizontal: space.lg,
        paddingVertical: space.snug,
        borderRadius: radius.xl,
        borderCurve: 'continuous',
        backgroundColor: colors.card,
        boxShadow: shadow.float,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Avatar name={request.from.name} id={request.from.id} size={36} />
      <View style={{ flex: 1 }}>
        <Text style={[type.label, { color: colors.text }]} numberOfLines={1}>
          {request.from.name} wants to play
        </Text>
        <Text style={[type.caption, { color: colors.muted, fontVariant: ['tabular-nums'] }]} numberOfLines={1}>
          {court ? `${spotName(court)} · ` : ''}
          {seconds}s to answer
        </Text>
      </View>
      <Text style={[type.chip, { color: colors.primaryText }]}>Answer</Text>
    </Pressable>
  );
}

/** Filters or search left nothing on the map. */
export function NothingMatches({ message, onClear }: { message: string; onClear: () => void }) {
  return (
    <View
      style={{
        gap: space.sm,
        padding: space.lg,
        borderRadius: radius.xl,
        borderCurve: 'continuous',
        backgroundColor: colors.card,
        boxShadow: shadow.float,
      }}
    >
      <Text style={[type.label, { color: colors.text, textAlign: 'center' }]}>{message}</Text>
      <Button label="Show all spots" variant="ghost" size="sm" onPress={onClear} />
    </View>
  );
}
