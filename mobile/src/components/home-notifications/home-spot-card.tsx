import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { LiveDot } from '@/components/live-dot';
import { tap } from '@/components/tap';
import { useCheckIn } from '@/components/use-check-in';
import { checkOut, useLiveCounts, useMyCheckIn, useNow, useOpenHour } from '@/features/community/store';
import { spotName } from '@/features/courts/format';
import type { Court } from '@/features/courts/osm';
import { checkInRefusalText } from '@/features/games/check-in-flow';
import { homeSpotLine } from '@/features/home/home-cards';
import { useHomeSpot } from '@/features/profile/use-home-spot';
import { colors, fonts, radius, space, type } from '@/theme/tokens';

/** The design's card button is a little taller than Button's `sm`. */
const CTA_HEIGHT = 46;
const ctaStyle = { minHeight: CTA_HEIGHT, borderRadius: radius.md };

type Props = {
  /** Short feedback for a toast, e.g. "You're 1.2 km away…". */
  onMessage: (text: string) => void;
};

/** The purple "Your home spot" card: who's there, the open hour, and Check in. */
export function HomeSpotCard({ onMessage }: Props) {
  const court = useHomeSpot();
  return court ? <HomeSpot court={court} onMessage={onMessage} /> : <NoHomeSpot />;
}

function HomeSpot({ court, onMessage }: { court: Court } & Props) {
  const { checkIn } = useCheckIn({ navigate: 'push' });
  const liveCounts = useLiveCounts();
  const openHour = useOpenHour(court.id);
  const myCheckIn = useMyCheckIn();
  const now = useNow();

  const name = spotName(court);
  const here = liveCounts.get(court.id) ?? 0;
  const hereUntil = myCheckIn?.courtId === court.id ? myCheckIn.until : undefined;
  const line = homeSpotLine({ openHour, hereUntil, now });

  const checkInHere = () => {
    const refusal = checkIn(court);
    if (refusal?.kind === 'turn-on-location') router.push('/location-off');
    else if (refusal) onMessage(checkInRefusalText(refusal));
  };

  const cta =
    hereUntil === undefined
      ? { label: `Check in at ${name}`, run: checkInHere }
      : { label: `Leave ${name}`, run: checkOut };
  const openSpot = () => router.push({ pathname: '/court/[id]', params: { id: court.id } });

  return (
    <OpenSpotPressable onOpen={openSpot} cta={cta}>
      <SpotFrame>
        <SpotCardBody name={name} line={line} here={here} checkedIn={hereUntil !== undefined} cta={cta} />
      </SpotFrame>
    </OpenSpotPressable>
  );
}

type Cta = { label: string; run: () => void };

/**
 * Tapping the card (anywhere but its button) opens the spot's page, as in the design. The inner button
 * takes its own touches. A screen reader reads the card as one button, so the inner action is offered
 * as a custom action too (iOS hides an accessible element's children).
 */
function OpenSpotPressable({ onOpen, cta, children }: { onOpen: () => void; cta: Cta; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Opens your home spot's page"
      accessibilityActions={[{ name: 'activate' }, { name: 'cta', label: cta.label }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'cta') cta.run();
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

type BodyProps = { name: string; line: string; here: number; checkedIn: boolean; cta: Cta };

function SpotCardBody({ name, line, here, checkedIn, cta }: BodyProps) {
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
        <Eyebrow />
        {here > 0 ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.tight }}>
            <LiveDot />
            <Text style={[type.caption, { fontFamily: fonts.bodyHeavy, color: colors.inverse }]}>{here} playing now</Text>
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.md }}>
        <SpotText title={name} line={line} />
        {checkedIn ? (
          <Button label="Leave" accessibilityLabel={cta.label} variant="white" size="sm" onPress={cta.run} style={ctaStyle} />
        ) : (
          <Button label="Check in" accessibilityLabel={cta.label} variant="orange" size="sm" onPress={cta.run} style={ctaStyle} />
        )}
      </View>
    </>
  );
}

/** Nobody has checked in or joined anywhere yet: send them to the map. */
function NoHomeSpot() {
  return (
    <SpotFrame>
      <Eyebrow />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.md }}>
        <SpotText title="No home spot yet" line="Your first check-in at a spot makes it yours." />
        <Button label="Find a spot" variant="orange" size="sm" onPress={() => router.navigate('/map')} style={ctaStyle} />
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
  return <Text style={[type.eyebrow, { color: colors.onNightMuted }]}>Your home spot</Text>;
}

function SpotText({ title, line }: { title: string; line: string }) {
  return (
    <View style={{ flex: 1, gap: space.xxs }}>
      <Text accessibilityRole="header" numberOfLines={2} style={[type.heading, { color: colors.inverse }]}>
        {title}
      </Text>
      <Text style={[type.chip, { fontFamily: fonts.body, color: colors.onNightMuted }]}>{line}</Text>
    </View>
  );
}
