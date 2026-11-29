import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, Text, View, type ViewStyle } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { LiveDot } from '@/components/live-dot';
import { Blink, SlideIn } from '@/components/motion';
import { tap } from '@/components/tap';
import { useCheckIn } from '@/components/use-check-in';
import snapshot from '@/data/courts-snapshot.json';
import { checkOut, useCommunity, useLiveCounts, useMyCheckIn, useNow, useOpenHour, type BackendStatus } from '@/features/community/store';
import { spotName } from '@/features/courts/format';
import type { Court } from '@/features/courts/osm';
import { useCourt, useCourts } from '@/features/courts/use-courts';
import { checkInRefusalText, type CheckInRefusal } from '@/features/games/check-in-flow';
import { homeSpotLine } from '@/features/home/home-cards';
import { useT } from '@/features/i18n';
import { useHomeSpotId } from '@/features/profile/use-home-spot';
import { colors, fonts, radius, space, type } from '@/theme/tokens';

/** The design's card button is a little taller than Button's `sm`. */
const CTA_HEIGHT = 46;
const ctaStyle = { minHeight: CTA_HEIGHT, borderRadius: radius.md };

type Props = {
  /** Short feedback for a toast, e.g. "You're 1.2 km away…". */
  onMessage: (text: string) => void;
};

/**
 * Which court list `useCourt` looked in. The bundled snapshot is on screen until Overpass answers, and it
 * misses courts mapped since, so a spot missing from it is not proof the spot is gone.
 */
type CourtList = 'placeholder' | 'snapshot-fallback' | 'live';

type CardState =
  | { kind: 'spot'; court: Court }
  /** Your check-ins and communities, or the live court list, are still loading, and they may name your spot. */
  | { kind: 'loading' }
  /** There is a home spot, but the live court list didn't load and the bundled one lacks it. */
  | { kind: 'unavailable' }
  /** There is a home spot, but its court isn't in the live map data (any more). */
  | { kind: 'lost' }
  | { kind: 'none' };

/** Pure: which card to show. */
function cardState(id: string | undefined, court: Court | undefined, backend: BackendStatus, list: CourtList): CardState {
  if (court) return { kind: 'spot', court };
  if (id) return missingSpotState(list);
  if (backend === 'connecting') return { kind: 'loading' };
  return { kind: 'none' };
}

/** Pure: your home spot isn't in the court list we have. Only the live list may call it gone. */
function missingSpotState(list: CourtList): CardState {
  switch (list) {
    case 'placeholder':
      return { kind: 'loading' };
    case 'snapshot-fallback':
      return { kind: 'unavailable' };
    case 'live':
      return { kind: 'lost' };
  }
}

/** Pure: names the list from the query. */
function courtList(data: readonly Court[] | undefined, isPlaceholderData: boolean): CourtList {
  if (isPlaceholderData) return 'placeholder';
  // fetchCourts settles on the very same bundled array when every Overpass mirror fails (use-courts.ts).
  if (data === bundledSnapshot) return 'snapshot-fallback';
  return 'live';
}

const bundledSnapshot = snapshot as readonly Court[];

/** The purple "Your home spot" card: who's there, the open hour, and Check in. */
export function HomeSpotCard({ onMessage }: Props) {
  const t = useT();
  const id = useHomeSpotId();
  const court = useCourt(id);
  const courts = useCourts();
  const { backend } = useCommunity();
  const state = cardState(id, court, backend, courtList(courts.data, courts.isPlaceholderData));
  switch (state.kind) {
    case 'spot':
      return <HomeSpot court={state.court} onMessage={onMessage} />;
    case 'loading':
      return <LoadingSpot />;
    case 'unavailable':
      // No "Pick it again" here: the spot is probably fine, only the map didn't load.
      return <NoHomeSpot title={t('homeSpot.cantLoad')} line={t('homeSpot.cantLoadLine')} />;
    case 'lost':
      return <NoHomeSpot title={t('homeSpot.lost')} line={t('homeSpot.lostLine')} action={t('homeSpot.pickAgain')} />;
    case 'none':
      return <NoHomeSpot title={t('homeSpot.none')} line={t('homeSpot.noneLine')} action={t('homeSpot.findSpot')} />;
  }
}

type Cta = { label: string; run: () => void };

function HomeSpot({ court, onMessage }: { court: Court } & Props) {
  const t = useT();
  const { checkIn, checkInAnyway } = useCheckIn({ navigate: 'push' });
  const liveCounts = useLiveCounts();
  const openHour = useOpenHour(court.id);
  const myCheckIn = useMyCheckIn();
  const now = useNow();
  // The last refusal, so a development build can offer to check in anyway.
  const [refusal, setRefusal] = useState<CheckInRefusal | null>(null);

  const name = spotName(court);
  const here = liveCounts.get(court.id) ?? 0;
  const hereUntil = myCheckIn?.courtId === court.id ? myCheckIn.until : undefined;
  const checkedIn = hereUntil !== undefined;
  const line = homeSpotLine({ openHour, hereUntil, now });

  const handleRefusal = (next: CheckInRefusal | null) => {
    setRefusal(next);
    if (next?.kind === 'turn-on-location') router.push('/location-off');
    else if (next) onMessage(checkInRefusalText(next));
  };

  // Checked in already, the same call skips straight to finding a buddy (check-in-flow.ts).
  const main: Cta = {
    label: checkedIn ? t('homeSpot.findBuddyAt', { name }) : t('homeSpot.checkInAt', { name }),
    run: () => handleRefusal(checkIn(court)),
  };
  const leave: Cta = { label: t('homeSpot.leaveSpot', { name }), run: checkOut };
  const openSpot = () => router.push({ pathname: '/court/[id]', params: { id: court.id } });

  return (
    <View style={{ gap: space.sm }}>
      <OpenSpotPressable onOpen={openSpot} actions={checkedIn ? [main, leave] : [main]}>
        <SpotFrame>
          <SpotHeader here={here} />
          {checkedIn ? (
            <CheckedInBody name={name} line={line} findBuddy={main} leave={leave} />
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.md }}>
              <SpotText title={name} line={line} underline style={{ flex: 1 }} />
              <Button label={t('homeSpot.checkIn')} accessibilityLabel={main.label} variant="orange" size="sm" onPress={main.run} style={ctaStyle} />
            </View>
          )}
        </SpotFrame>
      </OpenSpotPressable>
      {/* Development builds only: demos rarely happen at the spot. checkInAnyway fakes the position, so never in release. */}
      {__DEV__ && refusal && !checkedIn ? (
        <SlideIn distance={14} duration={300}>
          <Button label="Check in anyway (testing)" variant="outline" size="sm" onPress={() => handleRefusal(checkInAnyway(court))} />
        </SlideIn>
      ) : null}
    </View>
  );
}

/**
 * Tapping the card (anywhere but its buttons) opens the spot's page, as in the design. The inner buttons
 * take their own touches. A screen reader reads the card as one button, so the inner actions are offered
 * as custom actions too (iOS hides an accessible element's children).
 */
function OpenSpotPressable({ onOpen, actions, children }: { onOpen: () => void; actions: Cta[]; children: ReactNode }) {
  const t = useT();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={t('homeSpot.opensPage')}
      accessibilityActions={[{ name: 'activate' }, ...actions.map((a) => ({ name: a.label, label: a.label }))]}
      onAccessibilityAction={(e) => {
        const action = actions.find((a) => a.label === e.nativeEvent.actionName);
        if (action) action.run();
        else onOpen();
      }}
      onPress={() => {
        tap();
        onOpen();
      }}
      style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1 })}
    >
      {children}
    </Pressable>
  );
}

function SpotHeader({ here }: { here: number }) {
  const t = useT();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
      <Eyebrow />
      {here > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.tight }}>
          <LiveDot />
          <Text style={[type.caption, { fontFamily: fonts.bodyHeavy, color: colors.inverse }]}>{t('homeSpot.playingNow', { count: here })}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** You're at your home spot: find someone to play, or leave. */
function CheckedInBody({ name, line, findBuddy, leave }: { name: string; line: string; findBuddy: Cta; leave: Cta }) {
  const t = useT();
  return (
    <>
      <SpotText title={name} line={line} underline />
      <SlideIn distance={14} duration={350} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Button
          label={t('homeSpot.findBuddy')}
          accessibilityLabel={findBuddy.label}
          variant="orange"
          size="sm"
          onPress={findBuddy.run}
          style={[ctaStyle, { flex: 1 }]}
        />
        <Button
          label={t('homeSpot.leave')}
          accessibilityLabel={leave.label}
          variant="ghostNight"
          size="sm"
          onPress={leave.run}
          style={[ctaStyle, { paddingHorizontal: space.lg }]}
        />
      </SlideIn>
    </>
  );
}

/** No spot to show: `action` picks one in "Pick your home spot" (change mode for a signed-in player). */
function NoHomeSpot({ title, line, action }: { title: string; line: string; action?: string }) {
  return (
    <SpotFrame>
      <Eyebrow />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.md }}>
        <SpotText title={title} line={line} style={{ flex: 1 }} />
        {action ? (
          <Button label={action} variant="orange" size="sm" onPress={() => router.push('/onboarding/home-spot')} style={ctaStyle} />
        ) : null}
      </View>
    </SpotFrame>
  );
}

/** Placeholder bars while your check-ins or the live courts load, so "No home spot yet" or "lost" never flashes first. */
function LoadingSpot() {
  const t = useT();
  return (
    <SpotFrame>
      <View accessible accessibilityLabel={t('homeSpot.loading')} style={{ gap: space.md }}>
        <Eyebrow />
        <Blink duration={1200} style={{ gap: space.sm }}>
          <View style={{ width: '60%', height: 22, borderRadius: radius.xs, backgroundColor: colors.primaryDeep }} />
          <View style={{ width: '40%', height: 14, borderRadius: radius.xs, backgroundColor: colors.primaryDeep }} />
        </Blink>
      </View>
    </SpotFrame>
  );
}

function SpotFrame({ children }: { children: ReactNode }) {
  return (
    <Card tone="primary" style={{ borderRadius: radius.card, paddingHorizontal: space.roomy }}>
      {children}
    </Card>
  );
}

function Eyebrow() {
  const t = useT();
  return <Text style={[type.eyebrow, { color: colors.onNightMuted }]}>{t('profile.yourHomeSpot')}</Text>;
}

/** `underline`: the spot's name reads as a link to its page, as in the design. */
function SpotText({ title, line, underline = false, style }: { title: string; line: string; underline?: boolean; style?: ViewStyle }) {
  return (
    <View style={[{ gap: space.xxs }, style]}>
      <Text
        accessibilityRole="header"
        numberOfLines={2}
        style={[type.heading, { color: colors.inverse, textDecorationLine: underline ? 'underline' : 'none' }]}
      >
        {title}
      </Text>
      <Text style={[type.chip, { fontFamily: fonts.body, color: colors.onNightMuted }]}>{line}</Text>
    </View>
  );
}
