/**
 * Design "10 Nobody here yet": you checked in and nobody else is at the spot.
 * You keep your coins; regulars are told; meanwhile, the nearest spot with
 * people and the spot's open hour. When a buddy arrives (usePendingRequests)
 * their request opens. Param `id` is the court id.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Toast } from '@/components/banner';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { useCoinsFromCheckIn } from '@/components/map-location-empty/hooks';
import { EmptyTable, LookingDots } from '@/components/map-location-empty/waiting-art';
import { OsmCredit } from '@/components/match-result-dispute/osm-credit';
import { Pill } from '@/components/pill';
import { Screen } from '@/components/screen';
import { BackButton, goBack } from '@/components/screen-header';
import { tap } from '@/components/tap';
import { openHourLabel, REMINDER_LEAD_MINUTES, type OpenHour } from '@/features/community/open-hours';
import {
  checkOut,
  remindOpenHour,
  useCourtCommunity,
  useHasReminder,
  useLiveCounts,
  useMyCheckIn,
  useOpenHour,
} from '@/features/community/store';
import { spotName, formatDistance } from '@/features/courts/format';
import { nearestLiveSpot, peopleAtSpotLabel, type LiveSpot } from '@/features/courts/map-spots';
import type { Court } from '@/features/courts/osm';
import { useCourt, useCourts } from '@/features/courts/use-courts';
import { usePendingRequests } from '@/features/games/store';
import { sportInSentence, t, useT } from '@/features/i18n';
import { useUserLocation } from '@/features/location/use-location';
import { colors, radius, space, touch, type } from '@/theme/tokens';

const backToMap = () => router.dismissTo('/map');

export default function NobodyHereScreen() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const court = useCourt(id);
  if (!court) {
    return (
      <Screen tone="night">
        <BackButton label={t('nav.backMap')} night onPress={backToMap} />
        <Text accessibilityRole="header" style={[type.title, { color: colors.inverse }]}>
          {t('nobody.gone')}
        </Text>
      </Screen>
    );
  }
  return <WaitingAtSpot court={court} />;
}

function WaitingAtSpot({ court }: { court: Court }) {
  const t = useT();
  const myCheckIn = useMyCheckIn();
  const imHere = myCheckIn?.courtId === court.id;
  const coins = useCoinsFromCheckIn(imHere ? myCheckIn : undefined);
  const [toast, setToast] = useState<string | null>(null);
  const hideToast = useCallback(() => setToast(null), []);

  // A buddy arrived and asked for a game: open the request. Deliberately also with "Match requests" off:
  // on this screen you are actively looking for a buddy, which is what that setting's prompts are for.
  const arrivedId = usePendingRequests().find((r) => r.courtId === court.id)?.id;
  useEffect(() => {
    if (arrivedId) router.replace({ pathname: '/request/[id]', params: { id: arrivedId } });
  }, [arrivedId]);

  return (
    <Screen tone="night" scroll contentStyle={{ paddingHorizontal: space.xl }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
        <BackButton label={t('nav.backMap')} night onPress={backToMap} />
        {imHere ? <Pill label={t('nobody.checkedIn', { spot: spotName(court) })} tone="night" round style={{ minHeight: 36, flexShrink: 1 }} /> : null}
      </View>

      <EmptyTable />

      <View style={{ gap: space.tight }}>
        <Text accessibilityRole="header" style={[type.title, { color: colors.inverse, textAlign: 'center' }]}>
          {t('nobody.first')}
        </Text>
        {imHere ? (
          <Text style={[type.body, { color: colors.onNightMuted, textAlign: 'center' }]}>
            {coins > 0 ? t('nobody.stillCoins', { count: coins }) : t('nobody.alreadyCoins')}
          </Text>
        ) : null}
      </View>

      <LookingCard courtId={court.id} />

      <WhileYouWait court={court} onNotify={setToast} />

      <View style={{ marginTop: 'auto', gap: space.snug }}>
        {/* Stay checked in and carry on; a buddy's request still opens wherever you are. */}
        <Button label={t('nobody.keepWaiting')} variant="orange" size="lg" onPress={goBack} />
        {imHere ? (
          <Button
            label={t('nobody.leave')}
            variant="ghostNight"
            size="sm"
            onPress={() => {
              checkOut();
              router.dismissTo('/');
            }}
          />
        ) : null}
      </View>
      <OsmCredit tone="night" />

      {toast ? <Toast message={toast} onHide={hideToast} /> : null}
    </Screen>
  );
}

function LookingCard({ courtId }: { courtId: string }) {
  const t = useT();
  const { memberCount, isMember } = useCourtCommunity(courtId);
  const regulars = memberCount - (isMember ? 1 : 0);
  return (
    <Card tone="night" elevation="flat" style={{ borderRadius: radius.xl, paddingVertical: space.cozy, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <View style={{ flex: 1 }}>
        <Text style={[type.label, { color: colors.inverse }]}>{t('nobody.looking')}</Text>
        <Text style={[type.caption, { color: colors.onNightMuted }]}>{toldLine(regulars)}</Text>
      </View>
      <LookingDots />
    </Card>
  );
}

// TODO(backend): regulars are told by push; in the demo one of them arrives later (games/store.ts).
function toldLine(regulars: number): string {
  if (regulars === 0) return t('nobody.anyone');
  return t('nobody.told', { count: regulars });
}

/** The nearest spot with people, and this spot's open hour; hidden when there's neither. */
function WhileYouWait({ court, onNotify }: { court: Court; onNotify: (message: string) => void }) {
  const t = useT();
  const { data: courts = [] } = useCourts();
  const liveCounts = useLiveCounts();
  const position = useUserLocation();
  const from = position ?? court;
  const nearest = useMemo(() => nearestLiveSpot(courts, liveCounts, from, court.id), [courts, liveCounts, from, court.id]);
  const openHour = useOpenHour(court.id);
  if (!nearest && !openHour) return null;
  return (
    <View style={{ gap: space.snug }}>
      <Text accessibilityRole="header" style={[type.eyebrow, { color: colors.onNightMuted }]}>
        {t('nobody.whileWaiting')}
      </Text>
      {nearest ? <NearestLiveRow nearest={nearest} /> : null}
      {openHour ? <OpenHourRow courtId={court.id} openHour={openHour} onNotify={onNotify} /> : null}
    </View>
  );
}

function NearestLiveRow({ nearest }: { nearest: LiveSpot }) {
  const t = useT();
  return (
    <WaitRow
      title={peopleAtSpotLabel(nearest.court, nearest.live)}
      subtitle={`${formatDistance(nearest.meters)} · ${sportInSentence(nearest.court.sport)}`}
      action={t('nobody.goThere')}
      onPress={() => router.dismissTo({ pathname: '/map', params: { court: nearest.court.id } })}
    />
  );
}

type OpenHourRowProps = { courtId: string; openHour: OpenHour; onNotify: (message: string) => void };

function OpenHourRow({ courtId, openHour, onNotify }: OpenHourRowProps) {
  const t = useT();
  const reminded = useHasReminder(courtId);

  const remind = () => {
    remindOpenHour(courtId)
      .then((result) => onNotify(reminderMessage(result)))
      .catch((e: unknown) => {
        console.warn('Reminder failed:', e);
        onNotify(t('nobody.reminderFailed'));
      });
  };

  return (
    <WaitRow
      title={t('openHour.is', { when: openHourLabel(openHour) })}
      subtitle={t('nobody.busiest')}
      action={reminded ? t('nobody.reminderSet') : t('nobody.remindMe')}
      onPress={reminded ? undefined : remind}
    />
  );
}

function reminderMessage(result: Awaited<ReturnType<typeof remindOpenHour>>): string {
  if (result === 'scheduled') return t('nobody.willRemind', { minutes: REMINDER_LEAD_MINUTES });
  if (process.env.EXPO_OS === 'web') return t('openHour.phoneOnly');
  if (result === 'not-allowed') return t('nobody.allowNotifications');
  return t('nobody.noOpenHour');
}

type RowProps = { title: string; subtitle: string; action: string; onPress?: () => void };

/** White row on the purple screen: what, where, and an action on the right. */
function WaitRow({ title, subtitle, action, onPress }: RowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}. ${action}`}
      aria-disabled={!onPress}
      disabled={!onPress}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={({ pressed }) => ({
        minHeight: touch + space.lg,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space.md,
        paddingHorizontal: space.lg,
        paddingVertical: space.sm,
        borderRadius: radius.lg,
        borderCurve: 'continuous',
        backgroundColor: colors.card,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={{ flex: 1 }}>
        <Text style={[type.label, { color: colors.text }]}>{title}</Text>
        <Text style={[type.caption, { color: colors.muted }]}>{subtitle}</Text>
      </View>
      <Text style={[type.chip, { color: onPress ? colors.primaryText : colors.muted }]}>{action}</Text>
    </Pressable>
  );
}
