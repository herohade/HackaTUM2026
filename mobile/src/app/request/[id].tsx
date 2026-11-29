/**
 * Design "12 Buddy found" (Match.dc.html). Param id = BuddyRequest id.
 * Waiting (20 s countdown) → accepted ("You're on!", then Game on) or over (declined/expired).
 * The phase is derived from the stored answer and the clock, so an expiry while
 * the screen is open needs no bookkeeping here. The phone buzzes once per
 * request, here, whichever way the screen was opened (a request that arrived,
 * or your own check-in finding someone).
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, Text, View } from 'react-native';

import { promptForAccount } from '@/components/auth/require-account';
import { buzzBuddyFound, buzzNotice } from '@/components/buzz';
import { LiveDot } from '@/components/live-dot';
import { BuddyCard } from '@/components/match-result-dispute/buddy-card';
import { BuddyFoundHero } from '@/components/match-result-dispute/buddy-found-hero';
import { NotFound } from '@/components/match-result-dispute/not-found';
import { OsmCredit } from '@/components/match-result-dispute/osm-credit';
import { RequestAccepted, RequestClosed, RequestCountdown } from '@/components/match-result-dispute/request-panels';
import { Blink } from '@/components/motion';
import { Pill } from '@/components/pill';
import { Screen } from '@/components/screen';
import { BackButton } from '@/components/screen-header';
import { useNoteShownRequest } from '@/components/use-arriving-requests';
import { useCommunity, useNow } from '@/features/community/store';
import { spotName } from '@/features/courts/format';
import { useCourt } from '@/features/courts/use-courts';
import { hasBuzzed, markBuzzed, shouldBuzz, shouldNoticeAccept } from '@/features/games/buddy-alert';
import { requestPhase, type RequestPhase } from '@/features/games/match-request';
import { timeLeft, type BuddyRequest, type RequestStatus } from '@/features/games/requests';
import { acceptRequest, declineRequest, findAnotherBuddy, useRequest } from '@/features/games/store';
import { sportLabel, t, useT } from '@/features/i18n';
import { colors, radius, space, type } from '@/theme/tokens';

/** The screen itself only needs whole seconds; the countdown ticks on its own. */
const SCREEN_TICK_MS = 1000;
/** The bar moves every 100 ms like the design's script. */
const COUNTDOWN_TICK_MS = 100;

const backToMap = () => router.dismissTo('/map');
const backToHome = () => router.dismissTo('/');

export default function BuddyFoundScreen() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { request, status, now } = useRequest(id, SCREEN_TICK_MS);
  const { backend } = useCommunity();

  if (request && status) return <BuddyFound openedAs={id} request={request} status={status} now={now} />;
  // Right after a cold start the requests are still loading: not gone yet.
  if (backend === 'connecting') return <RequestLoading />;
  return (
    <NotFound
      tone="night"
      title={t('request.goneTitle')}
      text={t('request.goneText')}
      backLabel={t('nav.backMap')}
      onBack={backToMap}
    />
  );
}

type BuddyFoundProps = { openedAs: string; request: BuddyRequest; status: RequestStatus; now: number };

function BuddyFound({ openedAs, request, status, now }: BuddyFoundProps) {
  const phase = usePhase(request, status);
  const spot = useSpotName(request);
  useNoteShownRequest(openedAs, request.id);
  useBuzzOnFirstWaiting(openedAs, request, phase, timeLeft(request, now).seconds);
  const localAccept = useNoticeAcceptFromBuddy(phase);

  const accept = () => {
    localAccept.started();
    const result = acceptRequest(request.id);
    if (result.ok) return;
    localAccept.failed();
    // A guest can't play: "Log in to play" opens. Other refusals show as the phase.
    if (result.reason === 'needs-profile') promptForAccount();
  };

  return (
    <Screen tone="night" scroll contentStyle={{ paddingHorizontal: space.xl, gap: space.cozy }}>
      <Backdrop />
      <Header place={spot ?? sportLabel(request.sport)} />
      <BuddyFoundHero />
      <BuddyCard request={request} />

      <View style={{ marginTop: 'auto' }}>
        {/* Accept/decline can only fail as expired or already answered; the phase comes from the store, so the screen shows that. */}
        {phase === 'waiting' ? <Countdown request={request} onAccept={accept} onDecline={() => declineRequest(request.id)} /> : null}
        {phase === 'accepted' ? <RequestAccepted buddyName={request.from.name} spotName={spot} onStart={() => openGame(request)} /> : null}
        {phase === 'over' ? <RequestClosed onFindAnother={() => findAnother(request)} onHome={backToHome} /> : null}
      </View>
      <OsmCredit tone="night" />
      <AnnounceExpiry expired={status === 'expired'} />
    </Screen>
  );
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

/**
 * The screen re-renders once a second, so the store's status can run up to a
 * second behind the clock. Wake up at the expiry itself, so the buttons don't
 * stay tappable on an empty bar.
 */
function usePhase(request: BuddyRequest, status: RequestStatus): RequestPhase {
  const [expiredByClock, setExpiredByClock] = useState(() => Date.now() >= request.expiresAt);
  useEffect(() => {
    const wait = request.expiresAt - Date.now();
    if (wait <= 0) return;
    const timer = setTimeout(() => setExpiredByClock(true), wait);
    return () => clearTimeout(timer);
  }, [request.expiresAt]);
  return requestPhase(status === 'pending' && expiredByClock ? 'expired' : status);
}

/** The court's name; undefined while the court isn't in the loaded map data. */
function useSpotName(request: BuddyRequest): string | undefined {
  const court = useCourt(request.courtId);
  return court ? spotName(court) : undefined;
}

/**
 * Buzz once per request, while the app is in front (a phone in a pocket can't
 * feel a buzz from a background app; Android drops it anyway). Keyed by both
 * the id the screen was opened with and the store's id, because the server may
 * hand back an existing request in place of the one this phone created.
 */
function useBuzzOnFirstWaiting(openedAs: string, request: BuddyRequest, phase: RequestPhase, secondsLeft: number) {
  const active = useAppActive();
  const { id, expiresAt } = request;
  useEffect(() => {
    if (!active) return;
    const alreadyBuzzed = hasBuzzed(openedAs) || hasBuzzed(id);
    const buzz = shouldBuzz({ phase, secondsLeft, alreadyBuzzed });
    // Marked even without a buzz: after the server swaps in its own id, that id
    // must count as buzzed too, or a screen opened under it buzzes again.
    if (alreadyBuzzed || buzz) {
      markBuzzed(openedAs, expiresAt);
      markBuzzed(id, expiresAt);
    }
    if (buzz) buzzBuddyFound();
  }, [active, openedAs, id, expiresAt, phase, secondsLeft]);
}

/**
 * A light buzz when your buddy accepted on their phone while you watched.
 * Returns how to record an accept tapped here, which needs no second buzz.
 */
function useNoticeAcceptFromBuddy(phase: RequestPhase): { started: () => void; failed: () => void } {
  const previous = useRef<RequestPhase | undefined>(undefined);
  const answeredHere = useRef(false);
  useEffect(() => {
    if (shouldNoticeAccept({ previous: previous.current, phase, answeredHere: answeredHere.current })) buzzNotice();
    previous.current = phase;
  }, [phase]);
  return {
    started: () => {
      answeredHere.current = true;
    },
    failed: () => {
      answeredHere.current = false;
    },
  };
}

function useAppActive(): boolean {
  const [active, setActive] = useState(() => isForeground(AppState.currentState));
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => setActive(isForeground(next)));
    return () => subscription.remove();
  }, []);
  return active;
}

/** At launch the state can still be unknown; only a known background state holds the buzz back. */
function isForeground(state: string | null | undefined): boolean {
  return state !== 'background' && state !== 'inactive';
}

/** Ticks ten times a second on its own, so the rest of the screen (Kindl, stars) isn't re-rendered with it. */
function Countdown({ request, onAccept, onDecline }: { request: BuddyRequest; onAccept: () => void; onDecline: () => void }) {
  const now = useNow(COUNTDOWN_TICK_MS);
  const left = timeLeft(request, now);
  return (
    <RequestCountdown
      secondsLeft={left.seconds}
      fraction={left.fraction}
      totalSeconds={Math.round((request.expiresAt - request.createdAt) / 1000)}
      onAccept={onAccept}
      onDecline={onDecline}
    />
  );
}

/** The design's one big circle behind the content, placed as in its 390 × 844 frame. */
function Backdrop() {
  return (
    <View
      aria-hidden
      style={{ position: 'absolute', left: -90, top: 90, width: 300, height: 300, borderRadius: radius.pill, backgroundColor: colors.nightRaised }}
    />
  );
}

function Header({ place }: { place: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
      {/* Back to wherever this opened from (Home, the map, a court page); Home after a cold start. */}
      <BackButton night />
      {/* Live dot: you and your buddy are at this court right now. */}
      <Pill tone="night" round label={place} leading={<LiveDot still />} style={{ minHeight: 36, paddingHorizontal: space.cozy, flexShrink: 1 }} labelStyle={type.chip} />
    </View>
  );
}

/** A cold start opened this screen before the requests loaded (a notification, a restored session). */
function RequestLoading() {
  const t = useT();
  return (
    <Screen tone="night">
      <View style={{ flexDirection: 'row' }}>
        <BackButton night />
      </View>
      <View accessible accessibilityLabel={t('request.loading')} accessibilityLiveRegion="polite" style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Blink duration={1200}>
          <Text style={[type.headingLarge, { color: colors.onNightMuted }]}>{t('common.loading')}</Text>
        </Blink>
      </View>
    </Screen>
  );
}

/** iOS doesn't announce a panel that appears; say it when time runs out (not when you tapped "Not now"). */
function AnnounceExpiry({ expired }: { expired: boolean }) {
  useEffect(() => {
    if (expired) AccessibilityInfo.announceForAccessibility(t('request.closedA11y'));
  }, [expired]);
  return null;
}
