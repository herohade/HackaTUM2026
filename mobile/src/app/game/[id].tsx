/**
 * Design "13 Game on" (MatchKindl.dc.html). Param id = Game id. Opened from
 * Buddy found's "Start the game", from Home's game card, or by itself after
 * the app restarts mid-game: two Kindls rally while the clock counts the time
 * since you accepted. "We're done" enters the result; "Cancel game" drops the
 * game (it never happened) and goes Home. Once anyone has entered a result,
 * the result screen takes over.
 */
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { KindlRally } from '@/components/kindl/kindl-rally';
import { LiveDot } from '@/components/live-dot';
import { GameMissing } from '@/components/match-result-dispute/game-missing';
import { OsmCredit } from '@/components/match-result-dispute/osm-credit';
import { PopIn } from '@/components/motion';
import { Pill } from '@/components/pill';
import { MAX_CONTENT_WIDTH, Screen } from '@/components/screen';
import { BackButton, goBack } from '@/components/screen-header';
import { useGamePresence } from '@/components/use-game-presence';
import { TextLink } from '@/components/welcome-offline/text-link';
import { spotName } from '@/features/courts/format';
import { useCourt } from '@/features/courts/use-courts';
import { cancelDestination, clockText } from '@/features/games/game-on';
import { opponentOf, type Game } from '@/features/games/results';
import { cancelGame } from '@/features/games/store';
import { sportLabel, t, useT } from '@/features/i18n';
import { ME_ID, useMe } from '@/features/profile/store';
import { colors, radius, space, type } from '@/theme/tokens';

const AVATAR = 46;
/** The rally sits in a raised panel with the screen's 24 pt gutters around it. */
const GUTTER = space.xl;
const BUTTON = { minHeight: 62, borderRadius: 22 } as const;

const toHome = () => router.dismissTo('/');

export default function GameOnScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { presence, markCancelledHere } = useGamePresence(id);

  if (presence.kind === 'missing') return <GameMissing missing={presence.missing} onHome={toHome} onBack={goBack} />;
  const { game, status } = presence;
  // A result is in (yours or theirs): the result screen shows where it stands.
  if (status.kind !== 'open') return <Redirect href={{ pathname: '/result/[id]', params: { id: game.id } }} />;
  return <GameOn game={game} onCancel={() => askToCancel(game, markCancelledHere)} />;
}

function GameOn({ game, onCancel }: { game: Game; onCancel: () => void }) {
  const t = useT();
  const insets = useSafeAreaInsets();
  return (
    <Screen
      tone="night"
      scroll
      contentStyle={{ paddingHorizontal: GUTTER, paddingTop: insets.top + space.frame, gap: space.roomy }}
    >
      <Header game={game} />
      <PopIn>
        <Text accessibilityRole="header" style={[type.display, { fontSize: 40, lineHeight: 44, color: colors.inverse, textAlign: 'center' }]}>
          {t('game.on')}
        </Text>
      </PopIn>
      <Rally />
      <Players game={game} />

      <View style={{ marginTop: 'auto', gap: space.sm }}>
        <Button
          label={t('game.done')}
          variant="orange"
          size="lg"
          style={BUTTON}
          labelStyle={{ fontSize: 21 }}
          onPress={() => router.replace({ pathname: '/result/[id]', params: { id: game.id } })}
        />
        <TextLink
          tone="night"
          label={t('game.cancel')}
          accessibilityHint={t('game.cancelHint')}
          onPress={onCancel}
        />
      </View>
      <OsmCredit tone="night" />
    </Screen>
  );
}

/** Cancelling ends the game on both phones, so it asks first. */
function askToCancel(game: Game, markCancelledHere: () => void) {
  const question = t('game.cancelQuestion', { name: opponentOf(game, ME_ID).name });
  const cancel = () => {
    markCancelledHere();
    leaveCancelledGame(game.id);
  };
  // react-native-web's Alert shows nothing, so the browser asks instead.
  if (process.env.EXPO_OS === 'web') {
    if (globalThis.confirm?.(question)) cancel();
    return;
  }
  Alert.alert(question, t('game.cancelNote'), [
    { text: t('game.keepPlaying'), style: 'cancel' },
    { text: t('game.cancel'), style: 'destructive', onPress: cancel },
  ]);
}

function leaveCancelledGame(gameId: string) {
  if (cancelDestination(cancelGame(gameId)) === 'result') {
    router.replace({ pathname: '/result/[id]', params: { id: gameId } });
    return;
  }
  toHome();
}

function Header({ game }: { game: Game }) {
  const t = useT();
  const court = useCourt(game.courtId);
  const name = court ? spotName(court) : sportLabel(game.sport);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
      <BackButton label={t('common.back')} onPress={goBack} night />
      {/* Live: both of you are at this spot right now. */}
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
        borderRadius: radius.sheet,
        borderCurve: 'continuous',
        backgroundColor: colors.nightRaised,
        paddingTop: space.frame,
        paddingBottom: space.snug,
        overflow: 'hidden',
      }}
    >
      <KindlRally width={inner} />
    </View>
  );
}

function Players({ game }: { game: Game }) {
  const t = useT();
  const me = useMe();
  const them = opponentOf(game, ME_ID);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1 }}>
        <Avatar name={me.name} id={ME_ID} size={AVATAR} ring />
        <Text style={[type.button, { color: colors.inverse }]}>{t('common.you')}</Text>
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

/**
 * Minutes and seconds since the game started, ticking every second. Counted
 * from the timestamp, not by adding up ticks, so it is right again the moment
 * the screen comes back after the phone was locked or the app was killed.
 */
function Clock({ since }: { since: number }) {
  const t = useT();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);
  const text = clockText(now - since);
  return (
    <View
      accessible
      accessibilityRole="timer"
      accessibilityLabel={t('game.timePlayed', { time: text })}
      style={{
        minWidth: 96,
        paddingVertical: space.tight,
        paddingHorizontal: space.cozy,
        borderRadius: radius.lg,
        borderCurve: 'continuous',
        backgroundColor: colors.nightSunken,
      }}
    >
      <Text style={[type.titleLarge, { fontSize: 30, lineHeight: 36, color: colors.inverse, textAlign: 'center', fontVariant: ['tabular-nums'] }]}>
        {text}
      </Text>
    </View>
  );
}
