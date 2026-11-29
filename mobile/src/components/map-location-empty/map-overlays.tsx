/**
 * Small floating pieces at the bottom of the map when no spot is selected
 * (the design shows only the selected-spot state): "N playing now" and the list
 * of where people are playing, a buddy request that came in, and "nothing matches".
 */
import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { LiveDot } from '@/components/live-dot';
import { Pill } from '@/components/pill';
import { tap } from '@/components/tap';
import { useNow } from '@/features/community/store';
import { formatDistance, spotName } from '@/features/courts/format';
import { hereNowLabel, playingNowLabel, type LiveSpot } from '@/features/courts/map-spots';
import { useCourt } from '@/features/courts/use-courts';
import { timeLeft } from '@/features/games/requests';
import { usePendingRequests } from '@/features/games/store';
import { sportInSentence, useT } from '@/features/i18n';
import { useSettings } from '@/features/profile/store';
import { colors, radius, shadow, space, touch, type } from '@/theme/tokens';

/** The list scrolls past this height, so it never covers the whole map. */
const LIVE_LIST_MAX_HEIGHT = 300;

type PillProps = { people: number; open: boolean; onPress: () => void };

/** "13 people playing now": opens and closes the list of where people are playing (it sits above). */
export function PlayingNowPill({ people, open, onPress }: PillProps) {
  const t = useT();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityHint={t('map.playingNowHint')}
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
      {/* The "back" chevron turned to point up (closed: the list opens above) or down (open). */}
      <View aria-hidden style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}>
        <Icon name="back" size={16} color={colors.onLiveSoft} />
      </View>
    </Pressable>
  );
}

type ListProps = { spots: LiveSpot[]; onPick: (spot: LiveSpot) => void };

/** "Where people are playing now": busiest first, then nearest. A row shows that spot on the map. */
export function PlayingNowList({ spots, onPick }: ListProps) {
  const t = useT();
  return (
    <View
      style={{
        backgroundColor: colors.card,
        borderRadius: radius.xl,
        borderCurve: 'continuous',
        boxShadow: shadow.float,
        paddingTop: space.md,
        paddingBottom: space.xs,
        overflow: 'hidden',
      }}
    >
      <Text accessibilityRole="header" style={[type.eyebrow, { color: colors.muted, paddingHorizontal: space.lg, paddingBottom: space.xs }]}>
        {t('map.wherePlaying')}
      </Text>
      <ScrollView style={{ maxHeight: LIVE_LIST_MAX_HEIGHT }} keyboardShouldPersistTaps="handled">
        {spots.map((spot) => (
          <LiveSpotRow key={spot.court.id} spot={spot} onPick={onPick} />
        ))}
      </ScrollView>
    </View>
  );
}

function LiveSpotRow({ spot, onPick }: { spot: LiveSpot; onPick: (spot: LiveSpot) => void }) {
  const t = useT();
  const { court, live, meters } = spot;
  const name = spotName(court);
  const details = `${formatDistance(meters)} · ${sportInSentence(court.sport)}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${hereNowLabel(live)}. ${details}`}
      accessibilityHint={t('map.showSpotHint')}
      onPress={() => {
        tap();
        onPick(spot);
      }}
      style={({ pressed }) => ({
        minHeight: touch + space.md,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingHorizontal: space.lg,
        paddingVertical: space.sm,
        backgroundColor: pressed ? colors.primarySoft : colors.card,
      })}
    >
      <View style={{ flex: 1 }}>
        <Text style={[type.label, { color: colors.text }]} numberOfLines={1}>
          {name}
        </Text>
        <Text style={[type.caption, { color: colors.muted }]} numberOfLines={1}>
          {details}
        </Text>
      </View>
      <Pill tone="live" round label={hereNowLabel(live)} leading={<LiveDot still size={7} />} labelStyle={{ fontVariant: ['tabular-nums'] }} />
    </Pressable>
  );
}

/**
 * A buddy request waiting for you. It expires in seconds, so it shows over the
 * map instead of only in Notifications. Hidden with "Match requests" off.
 */
export function RequestNudge() {
  const t = useT();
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
      accessibilityLabel={court ? t('map.nudgeA11yAt', { name: request.from.name, spot: spotName(court), count: seconds }) : t('map.nudgeA11y', { name: request.from.name, count: seconds })}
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
          {t('map.wantsToPlay', { name: request.from.name })}
        </Text>
        <Text style={[type.caption, { color: colors.muted, fontVariant: ['tabular-nums'] }]} numberOfLines={1}>
          {court ? `${spotName(court)} · ` : ''}
          {t('map.secondsToAnswer', { count: seconds })}
        </Text>
      </View>
      <Text style={[type.chip, { color: colors.primaryText }]}>{t('map.answer')}</Text>
    </Pressable>
  );
}

/** Filters or search left nothing on the map. */
export function NothingMatches({ message, onClear }: { message: string; onClear: () => void }) {
  const t = useT();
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
      <Button label={t('map.showAllSpots')} variant="ghost" size="sm" onPress={onClear} />
    </View>
  );
}
