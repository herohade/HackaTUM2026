// Host tools (design 20, HostTools.dc.html): jobs for this season's hosts, the spot's most active regulars
// (features/spot/hosts.ts): set the open hour, pin a note on the spot wall, say Servus to newcomers, check
// repair reports. Opened from the host's tile on the spot page.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { OsmCredit } from '@/components/match-result-dispute/osm-credit';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { CustomHours } from '@/components/spot/custom-hours';
import { Stepper } from '@/components/ui';
import { TextLink } from '@/components/welcome-offline/text-link';
import { openHourLabel, type OpenHour, type Weekday } from '@/features/community/open-hours';
import { HOURS_PRESETS, hoursLabel } from '@/features/community/facts';
import { setOpenHour, useCommunity, useNow, useOpenHour, vote } from '@/features/community/store';
import type { User } from '@/features/community/types';
import { spotName } from '@/features/courts/format';
import type { Court } from '@/features/courts/osm';
import { useCourt } from '@/features/courts/use-courts';
import { timeAgo } from '@/features/home/home-feed';
import { dateFormat, useT } from '@/features/i18n';
import { berlinWeek } from '@/features/points/rules';
import { ME_ID, useMe } from '@/features/profile/store';
import { HOSTS_PER_SEASON } from '@/features/spot/hosts';
import { greet, NOTE_MAX, pinNote, reviewReport, unpinNote, useGreeted, useSpotWall } from '@/features/spot/store';
import { useSpotHours } from '@/features/spot/use-spot-hours';
import { useSpotPeople } from '@/features/spot/use-spot-people';
import { colors, radius, shadow, space, type } from '@/theme/tokens';

/** Monday first, as weeks start in Munich. */
const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 0];
/** "Mon" / "Mo." */
const shortWeekday = (day: Weekday) => dateFormat({ weekday: 'short' }).format(new Date(2023, 0, 1 + day));
/** Courts are outdoors: open hours between 7:00 and 21:00 starts. */
const FIRST_HOUR = 7;
const LAST_HOUR = 21;

export default function HostToolsScreen() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const court = useCourt(id);
  const { iAmHost: host } = useSpotPeople(id);

  if (!court) {
    return (
      <Screen>
        <Stack.Screen options={{ headerShown: false }} />
        <ScreenHeader title={t('spot.hostTools')} backLabel={t('common.back')} />
        <Text style={[type.body, { color: colors.muted }]}>{t('court.gone')}</Text>
      </Screen>
    );
  }

  return (
    <Screen scroll contentStyle={{ gap: space.md }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader title={t('spot.hostTools')} subtitle={spotName(court)} backLabel={t('host.back')} />

      {host ? (
        <Card tone="primary" elevation="high" style={{ gap: space.xxs }}>
          <Text style={[type.section, { color: colors.inverse }]}>{t('host.youreHost')}</Text>
          <Text style={[type.chip, { color: colors.onNightMuted }]}>{t('host.jobsNotPerks')}</Text>
        </Card>
      ) : (
        <Card tone="primary" elevation="high" style={{ gap: space.xxs }}>
          <Text style={[type.section, { color: colors.inverse }]}>{t('host.only')}</Text>
          <Text style={[type.chip, { color: colors.onNightMuted }]}>
            {__DEV__ ? "Testing: you're not a host here, but dev builds can try the tools." : t('host.howToBecome', { count: HOSTS_PER_SEASON })}
          </Text>
        </Card>
      )}

      {host || __DEV__ ? (
        <>
          <OpeningHoursCard court={court} />
          <OpenHourCard courtId={court.id} />
          <PinNoteCard courtId={court.id} />
          <Newcomers courtId={court.id} />
          <RepairReports courtId={court.id} />
        </>
      ) : null}

      <View style={{ marginTop: 'auto', paddingTop: space.md, alignItems: 'center', gap: space.xs }}>
        <Text style={[type.caption, { color: colors.muted, textAlign: 'center' }]}>
          {t('host.whoHosts', { count: HOSTS_PER_SEASON })}
        </Text>
        <TextLink tone="light" label={t('wallet.seeRanks')} onPress={() => router.dismissTo('/ranks')} />
        <OsmCredit />
      </View>
    </Screen>
  );
}

/** When the spot opens and closes. The host's answer wins over votes and OpenStreetMap (use-spot-hours.ts). */
function OpeningHoursCard({ court }: { court: Court }) {
  const t = useT();
  const hours = useSpotHours(court);
  const { votes } = useCommunity();
  const [editing, setEditing] = useState(false);
  // vote() takes a vote back when it's cast again; setting the same hours again should keep them.
  const mine = votes.find((v) => v.courtId === court.id && v.topic === 'hours' && v.userId === ME_ID)?.value;
  const set = (value: string) => {
    if (value !== mine) vote(court.id, 'hours', value);
    setEditing(false);
  };
  return (
    <Card elevation="high" style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Text style={[type.label, { color: colors.text }]}>{t('court.openingHours')}</Text>
          <Text style={[type.caption, { color: colors.muted }]}>
            {hours.answer ? `${hoursLabel(hours.answer)}${hours.source === 'host' ? ` · ${t('court.setByHost')}` : ''}` : t('court.notKnown')}
          </Text>
        </View>
        {!editing ? <Button label={hours.answer ? t('host.change') : t('host.setThem')} variant="card" size="sm" onPress={() => setEditing(true)} /> : null}
      </View>
      {editing ? (
        <View style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.tight }}>
            {HOURS_PRESETS.map((p) => (
              <Chip key={p.value} label={p.label} selected={hours.answer === p.value} onPress={() => set(p.value)} />
            ))}
          </View>
          <Text style={[type.caption, { color: colors.muted }]}>{t('host.orSet')}</Text>
          <CustomHours startOpen initial={hours.answer} onSubmit={set} submitLabel={(from, to) => t('host.openClose', { from: `${from}:00`, to: `${to}:00` })} />
          <Button label={t('common.cancel')} variant="outline" size="sm" onPress={() => setEditing(false)} />
        </View>
      ) : null}
    </Card>
  );
}

function OpenHourCard({ courtId }: { courtId: string }) {
  const t = useT();
  const openHour = useOpenHour(courtId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<OpenHour>(openHour ?? { weekday: 4, hour: 18 });

  return (
    <Card elevation="high" style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Text style={[type.label, { color: colors.text }]}>{t('spot.openHour')}</Text>
          <Text style={[type.caption, { color: colors.muted }]}>{openHour ? openHourLabel(openHour) : t('spot.notSet')}</Text>
        </View>
        {!editing ? (
          <Button
            label={openHour ? t('host.change') : t('host.setIt')}
            variant="card"
            size="sm"
            onPress={() => {
              setDraft(openHour ?? { weekday: 4, hour: 18 });
              setEditing(true);
            }}
          />
        ) : null}
      </View>
      {editing ? (
        <View style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.tight }}>
            {WEEKDAYS.map((day) => (
              <Chip key={day} label={shortWeekday(day)} selected={draft.weekday === day} onPress={() => setDraft({ ...draft, weekday: day })} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.lg }}>
            <Stepper label="−" accessibilityLabel={t('host.earlier')} onPress={() => setDraft({ ...draft, hour: Math.max(FIRST_HOUR, draft.hour - 1) })} />
            <Text style={[type.heading, { color: colors.text, minWidth: 70, textAlign: 'center' }]}>{draft.hour}:00</Text>
            <Stepper label="+" accessibilityLabel={t('host.later')} onPress={() => setDraft({ ...draft, hour: Math.min(LAST_HOUR, draft.hour + 1) })} />
          </View>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button label={t('common.cancel')} variant="outline" size="sm" style={{ flex: 1 }} onPress={() => setEditing(false)} />
            <Button
              label={t('common.save')}
              size="sm"
              style={{ flex: 1 }}
              onPress={() => {
                setOpenHour(courtId, draft);
                setEditing(false);
              }}
            />
          </View>
        </View>
      ) : null}
    </Card>
  );
}

function PinNoteCard({ courtId }: { courtId: string }) {
  const t = useT();
  const me = useMe();
  const { pinned } = useSpotWall(courtId);
  const [text, setText] = useState('');
  const [done, setDone] = useState(false);

  return (
    <Card elevation="high" style={{ gap: space.snug }}>
      <Text nativeID="hostNote" style={[type.label, { color: colors.text }]}>
        {t('host.pinTitle')}
      </Text>
      {pinned ? (
        <View style={{ backgroundColor: colors.orangeSoft, borderRadius: radius.sm, padding: space.md, gap: space.xs }}>
          <Text style={[type.tab, { color: colors.onOrangeSoft }]}>{pinned.author.id === ME_ID ? t('host.pinnedByYou') : t('host.pinnedBy', { name: pinned.author.name })}</Text>
          <Text style={[type.caption, { color: colors.text }]}>{pinned.text}</Text>
          <TextLink tone="light" label={t('host.unpin')} onPress={() => unpinNote(pinned.id)} />
        </View>
      ) : null}
      <TextInput
        aria-labelledby="hostNote"
        value={text}
        onChangeText={(v) => {
          setText(v);
          setDone(false);
        }}
        placeholder={t('host.pinPlaceholder')}
        placeholderTextColor={colors.muted}
        maxLength={NOTE_MAX}
        multiline
        style={[
          type.body,
          { minHeight: 48, borderWidth: 2, borderColor: colors.outline, borderRadius: radius.sm, paddingHorizontal: space.md, paddingVertical: space.snug, color: colors.text },
        ]}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
        <Text accessibilityLiveRegion="polite" style={[type.caption, { color: colors.good, flex: 1 }]}>
          {done ? t('host.pinned') : ''}
        </Text>
        <Button
          label={t('host.pinIt')}
          size="sm"
          disabled={!text.trim()}
          onPress={() => {
            pinNote(courtId, me, text);
            setText('');
            setDone(true);
          }}
        />
      </View>
    </Card>
  );
}

/** People whose first verified visit at this spot was this week (Berlin). */
function Newcomers({ courtId }: { courtId: string }) {
  const t = useT();
  const { checkIns } = useCommunity();
  const now = useNow(60000);
  const greeted = useGreeted(courtId);
  const newcomers = useMemo(() => {
    const first = new Map<string, { user: User; at: number }>();
    for (const c of checkIns) {
      if (c.courtId !== courtId || !c.verified || c.user.id === ME_ID) continue;
      const seen = first.get(c.user.id);
      if (!seen || c.createdAt < seen.at) first.set(c.user.id, { user: c.user, at: c.createdAt });
    }
    const week = berlinWeek(now);
    return [...first.values()].filter((f) => berlinWeek(f.at) === week).sort((a, b) => b.at - a.at);
  }, [checkIns, courtId, now]);

  return (
    <Card elevation="high" style={{ gap: space.snug }}>
      <Text style={[type.label, { color: colors.text }]}>{t('host.newHere')}</Text>
      {newcomers.length === 0 ? <Text style={[type.caption, { color: colors.muted }]}>{t('host.noNewcomers')}</Text> : null}
      {newcomers.map(({ user, at }) => {
        const done = greeted.has(user.id);
        return (
          <View key={user.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.snug }}>
            <Avatar name={user.name} id={user.id} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={[type.chip, { color: colors.text }]}>{user.name}</Text>
              <Text style={[type.tab, { color: colors.muted }]}>{t('host.firstVisit', { day: dateFormat({ weekday: 'long' }).format(at) })}</Text>
            </View>
            {/* TODO(backend): send the Servus as a notification to them. */}
            <Button
              label={done ? t('host.servusSent') : t('host.sayServus')}
              variant="orange"
              size="sm"
              disabled={done}
              // Greeted: the design's flat teal chip, at full strength rather than faded like a disabled button.
              depth={done ? 0 : undefined}
              style={done ? { backgroundColor: colors.liveSoft, opacity: 1 } : undefined}
              labelStyle={done ? { color: colors.onLiveSoft } : undefined}
              accessibilityLabel={done ? t('host.servusSentTo', { name: user.name }) : t('host.sayServusTo', { name: user.name })}
              onPress={() => greet(courtId, user.id)}
            />
          </View>
        );
      })}
    </Card>
  );
}

function RepairReports({ courtId }: { courtId: string }) {
  const t = useT();
  const { openReports } = useSpotWall(courtId);
  const now = useNow();
  if (openReports.length === 0) return null;
  return (
    <>
      {openReports.map((r) => (
        <View
          key={r.id}
          style={{ backgroundColor: colors.orangeSoft, borderRadius: radius.xl, borderCurve: 'continuous', padding: space.lg, gap: space.snug, boxShadow: shadow.card }}
        >
          <View style={{ gap: space.xxs }}>
            <Text style={[type.eyebrow, { color: colors.onOrangeSoft }]}>{t('host.repairToCheck')}</Text>
            <Text style={[type.label, { color: colors.text }]}>{r.text}</Text>
            <Text style={[type.caption, { color: colors.onOrangeSoft }]}>
              {t('host.repairFrom', { name: r.author.name, ago: timeAgo(r.at, now) })}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {/* The design's flat ink and amber-outline buttons on the orange card. */}
            <Button
              label={t('host.broken')}
              size="sm"
              depth={0}
              style={{ flex: 1, backgroundColor: colors.text }}
              onPress={() => reviewReport(r.id, true)}
            />
            <Button
              label={t('host.fine')}
              variant="outline"
              size="sm"
              style={{ flex: 1, borderColor: colors.amber }}
              labelStyle={{ color: colors.onOrangeSoft }}
              onPress={() => reviewReport(r.id, false)}
            />
          </View>
        </View>
      ))}
    </>
  );
}
