/**
 * Design "13 Game on" (MatchKindl.dc.html). Param id = Game id. Opened from
 * Buddy found's "Start the game": two Kindls rally while the clock counts the
 * time since you accepted. "We're done" enters the result; "Cancel game"
 * drops the game (it never happened) and goes back to the map. Once anyone
 * has entered a result, the result screen takes over.
 */
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { KindlRally } from '@/components/kindl/kindl-rally';
import { LiveDot } from '@/components/live-dot';
import { NotFound } from '@/components/match-result-dispute/not-found';
import { OsmCredit } from '@/components/match-result-dispute/osm-credit';
import { Pill } from '@/components/pill';
import { MAX_CONTENT_WIDTH, Screen } from '@/components/screen';
import { BackButton, goBack } from '@/components/screen-header';
import { TextLink } from '@/components/welcome-offline/text-link';
import { spotName } from '@/features/courts/format';
import { SPORTS } from '@/features/courts/sports';
import { useCourt } from '@/features/courts/use-courts';
import { opponentOf, type Game } from '@/features/games/results';
import { cancelGame, useGame } from '@/features/games/store';
import { ME_ID, useMe } from '@/features/profile/store';
import { colors, radius, space, type } from '@/theme/tokens';

const AVATAR = 46;
/** The rally sits in a raised panel with the screen's 24 pt gutters around it. */
const GUTTER = space.xl;
const BUTTON = { minHeight: 62, borderRadius: 22 } as const;

const backToMap = () => router.dismissTo('/map');

export default function GameOnScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { game, status } = useGame(id);

  if (!game || !status) {
    return (
      <NotFound
        tone="night"
        title="Game cancelled"
        text="The game was cancelled, so it doesn't count for anyone. Check in at a court to find another buddy."
        backLabel="Back to map"
        onBack={backToMap}
      />
    );
  }
  // A result is in (yours or theirs): the result screen shows where it stands.
  if (status.kind !== 'open') return <Redirect href={{ pathname: '/result/[id]', params: { id: game.id } }} />;

  return (
    <Screen tone="night" scroll contentStyle={{ paddingHorizontal: GUTTER, gap: space.lg }}>
      <Header game={game} />
      <Text accessibilityRole="header" style={[type.display, { fontSize: 40, lineHeight: 44, color: colors.inverse, textAlign: 'center' }]}>
        Game on!
      </Text>
      <Rally />
      <Players game={game} />

      <View style={{ marginTop: 'auto', gap: space.sm }}>
        <Button
          label="We're done, enter result"
          variant="orange"
          size="lg"
          style={BUTTON}
          onPress={() => router.replace({ pathname: '/result/[id]', params: { id: game.id } })}
        />
        <TextLink
          tone="night"
          label="Cancel game"
          accessibilityHint="The game is dropped and you go back to the map"
          onPress={() => {
            cancelGame(game.id);
            backToMap();
          }}
        />
      </View>
      <OsmCredit tone="night" />
    </Screen>
  );
}

function Header({ game }: { game: Game }) {
  const court = useCourt(game.courtId);
  const name = court ? spotName(court) : SPORTS[game.sport].label;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
      <BackButton label="Back" onPress={goBack} night />
      <Pill
        tone="night"
        round
        label={name}
        leading={<LiveDot still />}
        style={{ minHeight: 36, paddingHorizontal: space.cozy, flexShrink: 1 }}
        labelStyle={type.chip}
      />
    </View>
  );
}

function Rally() {
  const { width } = useWindowDimensions();
  const inner = Math.min(width, MAX_CONTENT_WIDTH) - GUTTER * 2;
  return (
    <View
      style={{
        marginTop: 'auto',
        borderRadius: radius.panel,
        borderCurve: 'continuous',
        backgroundColor: colors.nightRaised,
        paddingTop: space.roomy,
        paddingBottom: space.sm,
        overflow: 'hidden',
      }}
    >
      <KindlRally width={inner} />
    </View>
  );
}

function Players({ game }: { game: Game }) {
  const me = useMe();
  const them = opponentOf(game, ME_ID);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1 }}>
        <Avatar name={me.name} id={ME_ID} size={AVATAR} ring />
        <Text style={[type.button, { color: colors.inverse }]}>You</Text>
      </View>
      <Clock since={game.createdAt} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1, justifyContent: 'flex-end' }}>
        <Text style={[type.button, { color: colors.inverse, flexShrink: 1 }]} numberOfLines={1}>
          {them.name}
        </Text>
        <Avatar name={them.name} id={them.id} size={AVATAR} ring />
      </View>
    </View>
  );
}

/** Minutes and seconds since the game started, ticking every second. */
function Clock({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);
  const secs = Math.max(0, Math.floor((now - since) / 1000));
  const text = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  return (
    <View
      accessible
      accessibilityRole="timer"
      accessibilityLabel={`Time played: ${text}`}
      style={{ minWidth: 96, paddingVertical: space.xs, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: colors.nightSunken }}
    >
      <Text style={[type.titleLarge, { fontSize: 30, lineHeight: 36, color: colors.inverse, textAlign: 'center', fontVariant: ['tabular-nums'] }]}>
        {text}
      </Text>
    </View>
  );
}
