/**
 * What used to be the "You" tab, in the new look: the court you're checked in
 * at (with "Leave court"), the spots you joined, and the matches you're in.
 * The profile design has no place for these, so they sit under the settings.
 */
import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import { LiveDot } from '@/components/live-dot';
import { DetailRow, DetailsCard, GroupTitle } from '@/components/ranks-profile/details-card';
import { useCourtsById } from '@/components/ranks-profile/use-ranks';
import { checkOut, isPlaying, isUpcoming, useCommunity, useLiveCounts, useMyCheckIn, useMyCommunities, useNow } from '@/features/community/store';
import { formatTime, formatWhen, spotName } from '@/features/courts/format';
import { colors, radius, space, type } from '@/theme/tokens';

function openCourt(id: string) {
  router.push({ pathname: '/court/[id]', params: { id } });
}

/** "You're at Westpark tables until 18:30" with "Leave court". Nothing while you're not checked in. */
export function CheckedInCard() {
  const myCheckIn = useMyCheckIn();
  const courts = useCourtsById();
  const court = myCheckIn ? courts.get(myCheckIn.courtId) : undefined;
  if (!myCheckIn || !court) return null;
  return (
    <View
      style={{
        backgroundColor: colors.liveSoft,
        borderRadius: radius.xl,
        borderCurve: 'continuous',
        padding: space.lg,
        gap: space.md,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <LiveDot />
        <Text style={[type.label, { flex: 1, color: colors.onLiveSoft }]} numberOfLines={2}>
          You&apos;re at {spotName(court)} until {formatTime(myCheckIn.until)}
        </Text>
      </View>
      <Button label="Leave court" variant="outline" size="sm" onPress={checkOut} />
    </View>
  );
}

/** The spots you joined: you hear when someone starts playing there. */
export function MySpots() {
  const joined = useMyCommunities();
  const courts = useCourtsById();
  const live = useLiveCounts();
  const spots = [...joined].flatMap((id) => {
    const court = courts.get(id);
    return court ? [{ id, name: spotName(court), here: live.get(id) ?? 0 }] : [];
  });

  return (
    <View style={{ gap: space.sm }}>
      <GroupTitle>Your spots</GroupTitle>
      {spots.length === 0 ? (
        <Text style={[type.caption, { color: colors.muted }]}>
          Join a spot from the map. You&apos;ll hear when someone starts playing there.
        </Text>
      ) : (
        <DetailsCard>
          {spots.map((s, i) => (
            <DetailRow
              key={s.id}
              label={s.name}
              value={s.here > 0 ? `${s.here} here now` : 'Nobody there now'}
              leading={s.here > 0 ? <LiveDot size={8} still /> : undefined}
              onPress={() => openCourt(s.id)}
              accessibilityHint="Opens the spot"
              last={i === spots.length - 1}
            />
          ))}
        </DetailsCard>
      )}
    </View>
  );
}

/** Upcoming matches you're in, and the way to all matches. */
export function MyMatches() {
  const { matches } = useCommunity();
  const now = useNow();
  const mine = matches.filter((m) => isPlaying(m) && isUpcoming(m, now)).sort((a, b) => a.startsAt - b.startsAt);

  return (
    <View style={{ gap: space.sm }}>
      <GroupTitle>Your matches</GroupTitle>
      <DetailsCard>
        {mine.map((m) => (
          <DetailRow
            key={m.id}
            label={m.title}
            value={formatWhen(m.startsAt)}
            onPress={() => openCourt(m.courtId)}
            accessibilityHint="Opens the spot of this match"
          />
        ))}
        <DetailRow
          label="All matches"
          value={mine.length === 0 ? 'None of yours yet' : undefined}
          onPress={() => router.push('/matches')}
          accessibilityHint="Opens every planned match"
          last
        />
      </DetailsCard>
    </View>
  );
}
