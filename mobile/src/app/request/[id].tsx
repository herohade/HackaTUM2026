/**
 * Design "4 Match request" (Match.dc.html). Param id = BuddyRequest id.
 * Waiting (20 s countdown) → accepted ("You're on!", then Game on) or over (declined/expired).
 * The phase is derived from the stored answer and the clock, so an expiry while
 * the screen is open needs no bookkeeping here.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { AccessibilityInfo, Text, View } from 'react-native';

import { promptForAccount } from '@/components/auth/require-account';
import { LiveDot } from '@/components/live-dot';
import { NotFound } from '@/components/match-result-dispute/not-found';
import { OsmCredit } from '@/components/match-result-dispute/osm-credit';
import { RequestAccepted, RequestClosed, RequestCountdown } from '@/components/match-result-dispute/request-panels';
import { Versus } from '@/components/match-result-dispute/versus';
import { Pill } from '@/components/pill';
import { Screen } from '@/components/screen';
import { BackButton } from '@/components/screen-header';
import { COINS } from '@/features/coins/ledger';
import { useCommunity } from '@/features/community/store';
import { districtById, type DistrictId } from '@/features/districts/districts';
import { spotName } from '@/features/courts/format';
import { SPORTS } from '@/features/courts/sports';
import { useCourt } from '@/features/courts/use-courts';
import { formatLabel, scoreFormat } from '@/features/games/format';
import { isRegularAt, requestPhase } from '@/features/games/match-request';
import { REQUEST_BEST_OF, timeLeft, type BuddyRequest } from '@/features/games/requests';
import { playedBefore } from '@/features/games/results';
import { acceptRequest, declineRequest, findAnotherBuddy, useGames, useRequest } from '@/features/games/store';
import { ME_ID, useMe } from '@/features/profile/store';
import { colors, radius, space, type } from '@/theme/tokens';

/** Countdown ticks: the bar moves every 100 ms like the design's script. */
const TICK_MS = 100;

const backToMap = () => router.dismissTo('/map');

export default function MatchRequestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { request, status, now } = useRequest(id, TICK_MS);

  if (!request || !status) {
    return (
      <NotFound
        tone="night"
        title="This request is gone"
        text="It may have closed already. Check in at a court to find a buddy."
        backLabel="Back to map"
        onBack={backToMap}
      />
    );
  }

  const phase = requestPhase(status);
  const left = timeLeft(request, now);
  return (
    <Screen tone="night" scroll contentStyle={{ paddingHorizontal: space.xl, gap: space.airy }}>
      <Backdrop />
      <Header request={request} />
      <Heading buddyName={request.from.name} />
      <Players request={request} />
      <Tags request={request} />

      <View style={{ marginTop: 'auto' }}>
        {/* Accept/decline can only fail as expired or already answered; the phase comes from the store, so the screen shows that. */}
        {phase === 'waiting' ? (
          <RequestCountdown
            secondsLeft={left.seconds}
            fraction={left.fraction}
            totalSeconds={Math.round((request.expiresAt - request.createdAt) / 1000)}
            onAccept={() => accept(request)}
            onDecline={() => declineRequest(request.id)}
          />
        ) : null}
        {phase === 'accepted' ? <RequestAccepted buddyName={request.from.name} onStart={() => openGame(request)} /> : null}
        {phase === 'over' ? <RequestClosed buddyName={request.from.name} onFindAnother={() => findAnother(request)} /> : null}
      </View>
      <OsmCredit tone="night" />
      <AnnounceExpiry expired={status === 'expired'} buddyName={request.from.name} />
    </Screen>
  );
}

/** A guest can't play: "Log in to play" opens. Other refusals show as the phase. */
function accept(request: BuddyRequest) {
  const result = acceptRequest(request.id);
  if (!result.ok && result.reason === 'needs-profile') promptForAccount();
}

/** Game on: the rally and the clock; its "We're done" enters the result. */
function openGame(request: BuddyRequest) {
  if (request.answer?.kind !== 'accepted') return;
  router.push({ pathname: '/game/[id]', params: { id: request.answer.gameId } });
}

/**
 * Pairs you again at the same court; nobody there → "Nobody here yet". When
 * your check-in there has ended, the spot's page offers to check in again.
 */
function findAnother(request: BuddyRequest) {
  const next = findAnotherBuddy(request.courtId, request.sport);
  switch (next.kind) {
    case 'request':
      router.replace({ pathname: '/request/[id]', params: { id: next.requestId } });
      return;
    case 'alone':
      router.replace({ pathname: '/nobody-here/[id]', params: { id: request.courtId } });
      return;
    case 'not-here':
      router.replace({ pathname: '/court/[id]', params: { id: request.courtId } });
  }
}

/** The two big circles behind the content, placed as in the design's 390 × 844 frame. */
const BACKDROP = [
  { left: -90, top: 120, width: 280, height: 280 },
  { right: -80, top: 380, width: 240, height: 240 },
] as const;

function Backdrop() {
  return BACKDROP.map((place) => (
    <View
      key={place.top}
      aria-hidden
      style={[{ position: 'absolute', borderRadius: radius.pill, backgroundColor: colors.nightRaised }, place]}
    />
  ));
}

function Header({ request }: { request: BuddyRequest }) {
  const court = useCourt(request.courtId);
  const name = court ? spotName(court) : SPORTS[request.sport].label;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
      <BackButton label="Back to map" onPress={backToMap} night />
      <Pill tone="night" round label={name} leading={<LiveDot still />} style={{ minHeight: 36, paddingHorizontal: space.cozy, flexShrink: 1 }} labelStyle={type.chip} />
    </View>
  );
}

function Heading({ buddyName }: { buddyName: string }) {
  return (
    <View style={{ gap: space.tight }}>
      <Text accessibilityRole="header" style={[type.hero, { color: colors.inverse, textAlign: 'center' }]}>
        Buddy found!
      </Text>
      {/* No table numbers in the data, so no "at table 2". */}
      <Text style={[type.body, { color: colors.onNightMuted, textAlign: 'center' }]}>{buddyName} is here and wants a game.</Text>
    </View>
  );
}

function Players({ request }: { request: BuddyRequest }) {
  const me = useMe();
  const { members } = useCommunity();
  const them = request.from;
  const theirTag = isRegularAt(them.id, request.courtId, members) ? 'Regular here' : districtName(them.district);
  return <Versus me={{ user: me, name: 'You', tag: districtName(me.district) }} them={{ user: them, name: them.name, tag: theirTag }} />;
}

function districtName(id: DistrictId | undefined): string | undefined {
  return id === undefined ? undefined : districtById(id).short;
}

function Tags({ request }: { request: BuddyRequest }) {
  const games = useGames();
  // Judged at the time of the request, so the tag doesn't vanish once the game is played.
  const newBuddy = !playedBefore(games, ME_ID, request.from.id, request.createdAt);
  const tag = { minHeight: 34, paddingHorizontal: space.cozy } as const;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm }}>
      <Pill tone="night" label={SPORTS[request.sport].label} style={tag} />
      <Pill tone="night" label={formatLabel(scoreFormat(request.sport, REQUEST_BEST_OF))} style={tag} />
      {newBuddy ? <Pill tone="night" label={`New buddy +${COINS.newBuddy}`} style={tag} /> : null}
    </View>
  );
}

/** iOS doesn't announce a panel that appears; say it when time runs out (not when you tapped "Not now"). */
function AnnounceExpiry({ expired, buddyName }: { expired: boolean; buddyName: string }) {
  useEffect(() => {
    if (expired) AccessibilityInfo.announceForAccessibility(`The request has closed. ${buddyName} will be matched with someone else.`);
  }, [expired, buddyName]);
  return null;
}
