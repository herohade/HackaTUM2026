// Weekly recap (design 19, Recap.dc.html): the Monday recap of last week for your district and home spot,
// from the week's check-ins and community points (features/spot/recap.ts). Opened from the "Your weekly
// recap is ready" notification; `week` (a Berlin week number) picks another week.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Toast } from '@/components/banner';
import { Button } from '@/components/button';
import { OsmCredit } from '@/components/match-result-dispute/osm-credit';
import { Animate, Spin } from '@/components/motion';
import { Pill } from '@/components/pill';
import { Screen } from '@/components/screen';
import { goBack } from '@/components/screen-header';
import { tap } from '@/components/tap';
import { useLastWeekHolders } from '@/features/coins/hooks';
import { seasonAt } from '@/features/coins/season';
import { useCommunity, useNow } from '@/features/community/store';
import { spotName } from '@/features/courts/format';
import { useCourts } from '@/features/courts/use-courts';
import { districtById, districtOfCourt, type DistrictId } from '@/features/districts/districts';
import { useT } from '@/features/i18n';
import { berlinWeek, berlinWeekStart } from '@/features/points/rules';
import { ME_ID, useMe } from '@/features/profile/store';
import { useHomeSpot } from '@/features/profile/use-home-spot';
import { usePointsRecords } from '@/features/spot/records';
import { weeklyRecap } from '@/features/spot/recap';
import { postNote } from '@/features/spot/store';
import { WEEK } from '@/features/time/week';
import { chunky, colors, radius, space, type } from '@/theme/tokens';

const ENTER = {
  '0%': { transform: [{ translateY: 16 }], opacity: 0 },
  '100%': { transform: [{ translateY: 0 }], opacity: 1 },
};

export default function RecapScreen() {
  const t = useT();
  const params = useLocalSearchParams<{ week?: string }>();
  const now = useNow(60000);
  const me = useMe();
  const home = useHomeSpot();
  const { checkIns } = useCommunity();
  const records = usePointsRecords();
  const holders = useLastWeekHolders();
  const { data: courts } = useCourts();
  const [shared, setShared] = useState(false);
  const [toast, setToast] = useState(false);

  // The Monday recap is about the week that just ended.
  const week = Number.isFinite(Number(params.week)) && params.week ? Number(params.week) : berlinWeek(now) - 1;
  const districtId: DistrictId | undefined = me.district ?? (home ? districtOfCourt(home).id : undefined);
  const byId = useMemo(() => new Map((courts ?? []).map((c) => [c.id, c])), [courts]);

  const recap = useMemo(() => {
    if (districtId === undefined) return undefined;
    const districtOf = (courtId: string) => {
      const c = byId.get(courtId);
      return c ? districtOfCourt(c).id : undefined;
    };
    return weeklyRecap<DistrictId>({
      week,
      district: districtId,
      districtName: districtById(districtId).short,
      districtOf,
      nameOf: (d) => districtById(d).short,
      checkIns,
      records,
      holders: new Map([...holders].map(([courtId, h]) => [courtId, h.district])),
      meId: ME_ID,
    });
  }, [districtId, byId, week, checkIns, records, holders]);

  const season = seasonAt(berlinWeekStart(week));
  const weekOfSeason = Math.max(1, Math.floor((berlinWeekStart(week) - season.startsAt) / WEEK) + 1);
  const spot = recap?.spotOfWeek ? byId.get(recap.spotOfWeek) : undefined;

  const share = () => {
    if (!home || !recap) return;
    postNote(home.id, me, t('recap.note', { headline: recap.headline }));
    setShared(true);
    setToast(true);
  };

  return (
    <Screen tone="night" scroll contentStyle={{ gap: space.lg }}>
      <Stack.Screen options={{ headerShown: false, contentStyle: { backgroundColor: colors.night } }} />

      {/* Decoration: a big raised circle and a slowly turning star (still with reduced motion). */}
      <View aria-hidden pointerEvents="none" style={{ position: 'absolute', right: -70, top: -60, width: 240, height: 240, borderRadius: 120, backgroundColor: colors.nightRaised }} />
      <Spin duration={16000} style={{ position: 'absolute', right: 34, top: 92 }}>
        <Svg aria-hidden width={34} height={34} viewBox="0 0 24 24">
          <Path fill={colors.orange} d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
        </Svg>
      </Spin>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <CloseButton />
        <Pill label={t('recap.weekSeason', { week: weekOfSeason, season: season.number })} tone="night" round style={{ minHeight: 36 }} />
      </View>

      {!recap ? (
        <View style={{ gap: space.md }}>
          <Text accessibilityRole="header" style={[type.hero, { color: colors.inverse }]}>
            {t('recap.none')}
          </Text>
          <Text style={[type.body, { color: colors.onNightMuted }]}>
            {t('recap.noneLine')}
          </Text>
        </View>
      ) : (
        <>
          <Animate loop={false} duration={500} easing="ease-out" keyframes={ENTER} style={{ gap: space.sm }}>
            <Text style={[type.eyebrow, { color: colors.orangeLight, fontSize: 13 }]}>{t('recap.eyebrow')}</Text>
            <Text accessibilityRole="header" style={[type.hero, { color: colors.inverse, lineHeight: 37 }]}>
              {recap.headline}
            </Text>
            <Text style={[type.body, { color: colors.onNightMuted }]}>{recap.body}</Text>
          </Animate>

          <Animate loop={false} duration={500} delay={120} easing="ease-out" keyframes={ENTER} style={{ flexDirection: 'row', gap: space.snug }}>
            <Stat value={recap.visits} label={t('recap.statVisits')} />
            <Stat value={recap.newBuddies} label={t('recap.statBuddies')} />
            <Stat value={recap.spotsHeld} label={t('recap.statHeld')} />
          </Animate>

          <Animate loop={false} duration={500} delay={240} easing="ease-out" keyframes={ENTER} style={{ gap: space.snug }}>
            {spot ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${t('recap.spotOfWeek')}: ${spotName(spot)}`}
                onPress={() => {
                  tap();
                  router.push({ pathname: '/court/[id]', params: { id: spot.id } });
                }}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space.md,
                  borderRadius: radius.xl,
                  borderCurve: 'continuous',
                  backgroundColor: colors.orange,
                  paddingVertical: space.md,
                  paddingHorizontal: space.cozy,
                  boxShadow: chunky(5, colors.orangeShadow),
                  opacity: pressed ? 0.85 : 1,
                })}
              >
                <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={[type.subhead, { color: colors.text }]}>{spotName(spot).slice(0, 1).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[type.eyebrow, { color: colors.text }]}>{t('recap.spotOfWeek')}</Text>
                  <Text style={[type.section, { color: colors.text }]} numberOfLines={1}>
                    {spotName(spot)}
                  </Text>
                </View>
              </Pressable>
            ) : null}
            {recap.goodNews ? (
              <View style={{ borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.card, paddingVertical: space.md, paddingHorizontal: space.cozy, gap: space.xxs }}>
                <Text style={[type.eyebrow, { color: colors.muted }]}>{t('recap.goodNewsTitle')}</Text>
                <Text style={[type.label, { color: colors.text, fontFamily: type.caption.fontFamily, fontSize: 15 }]}>{recap.goodNews}</Text>
              </View>
            ) : null}
            <View style={{ borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.mint, paddingVertical: space.md, paddingHorizontal: space.cozy, gap: space.xxs }}>
              <Text style={[type.eyebrow, { color: colors.onTeal }]}>{t('recap.yourPart')}</Text>
              <Text style={[type.label, { color: colors.onTeal, fontFamily: type.caption.fontFamily, fontSize: 15 }]}>
                {recap.myPoints === 0
                  ? t('recap.satOut')
                  : recap.myWelcomes > 0
                    ? t('recap.addedWelcomed', { points: recap.myPoints, count: recap.myWelcomes })
                    : t('recap.added', { count: recap.myPoints })}
              </Text>
            </View>
          </Animate>

          <View style={{ marginTop: 'auto', gap: space.sm }}>
            {home ? (
              <Button
                label={shared ? t('recap.shared') : t('recap.share')}
                variant="white"
                disabled={shared}
                accessibilityHint={t('recap.shareHint', { spot: spotName(home) })}
                onPress={share}
              />
            ) : null}
            <Text style={[type.tab, { color: colors.onNightMuted, textAlign: 'center' }]}>{t('recap.writtenFrom')}</Text>
            <OsmCredit tone="night" />
          </View>
        </>
      )}
      {toast ? <Toast message={t('recap.posted')} onHide={() => setToast(false)} /> : null}
    </Screen>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={{ flex: 1, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: colors.nightRaised, paddingVertical: space.md, paddingHorizontal: space.sm, alignItems: 'center', gap: space.xxs }}>
      <Text style={[type.headingLarge, { color: colors.inverse, fontSize: 26, lineHeight: 30, fontVariant: ['tabular-nums'] }]}>{value}</Text>
      <Text style={[type.tab, { color: colors.onNightMuted }]}>{label}</Text>
    </View>
  );
}

/** The design's close button: an X on a raised square (the icon set has no X). */
function CloseButton() {
  const t = useT();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.close')}
      onPress={() => {
        tap();
        goBack();
      }}
      style={({ pressed }) => ({
        width: 46,
        height: 46,
        borderRadius: radius.md + 4,
        backgroundColor: colors.nightRaised,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Svg aria-hidden width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.inverse} strokeWidth={2.4} strokeLinecap="round">
        <Path d="M6 6l12 12M18 6L6 18" />
      </Svg>
    </Pressable>
  );
}

