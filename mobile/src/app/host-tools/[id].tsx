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
import { berlinWeek } from '@/features/points/rules';
import { ME_ID, useMe } from '@/features/profile/store';
import { HOSTS_PER_SEASON } from '@/features/spot/hosts';
import { greet, NOTE_MAX, pinNote, reviewReport, unpinNote, useGreeted, useSpotWall } from '@/features/spot/store';
import { useSpotHours } from '@/features/spot/use-spot-hours';
import { useSpotPeople } from '@/features/spot/use-spot-people';
import { colors, radius, shadow, space, type } from '@/theme/tokens';

const WEEKDAYS: { day: Weekday; label: string }[] = [
  { day: 1, label: 'Mon' },
  { day: 2, label: 'Tue' },
  { day: 3, label: 'Wed' },
  { day: 4, label: 'Thu' },
  { day: 5, label: 'Fri' },
  { day: 6, label: 'Sat' },
  { day: 0, label: 'Sun' },
];
/** Courts are outdoors: open hours between 7:00 and 21:00 starts. */
const FIRST_HOUR = 7;
const LAST_HOUR = 21;
const weekdayName = new Intl.DateTimeFormat('en-GB', { weekday: 'long' });

export default function HostToolsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const court = useCourt(id);
  const { iAmHost: host } = useSpotPeople(id);

  if (!court) {
    return (
      <Screen>
        <Stack.Screen options={{ headerShown: false }} />
        <ScreenHeader title="Host tools" backLabel="Back" />
        <Text style={[type.body, { color: colors.muted }]}>This court isn&apos;t in the map data any more.</Text>
      </Screen>
    );
  }

  return (
    <Screen scroll contentStyle={{ gap: space.md }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader title="Host tools" subtitle={spotName(court)} backLabel="Back to your spot" />

      {host ? (
        <Card tone="primary" elevation="high" style={{ gap: space.xxs }}>
          <Text style={[type.section, { color: colors.inverse }]}>You&apos;re a host this season</Text>
          <Text style={[type.chip, { color: colors.onNightMuted }]}>Hosts get jobs, not perks. Everyone can still do everything else in the app.</Text>
        </Card>
      ) : (
        <Card tone="primary" elevation="high" style={{ gap: space.xxs }}>
          <Text style={[type.section, { color: colors.inverse }]}>Hosts only</Text>
          <Text style={[type.chip, { color: colors.onNightMuted }]}>
            {__DEV__
              ? "Testing: you're not a host here, but dev builds can try the tools."
              : `The ${HOSTS_PER_SEASON} most active regulars host each season. Keep playing here with new buddies to become one.`}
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
          The {HOSTS_PER_SEASON} most active regulars host each season.
        </Text>
        <TextLink tone="light" label="See the ranks" onPress={() => router.dismissTo('/ranks')} />
        <OsmCredit />
      </View>
    </Screen>
  );
}

/** When the spot opens and closes. The host's answer wins over votes and OpenStreetMap (use-spot-hours.ts). */
function OpeningHoursCard({ court }: { court: Court }) {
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
          <Text style={[type.label, { color: colors.text }]}>Opening hours</Text>
          <Text style={[type.caption, { color: colors.muted }]}>
            {hours.answer ? `${hoursLabel(hours.answer)}${hours.source === 'host' ? ' · set by a host' : ''}` : 'Not known yet'}
          </Text>
        </View>
        {!editing ? <Button label={hours.answer ? 'Change' : 'Set them'} variant="card" size="sm" onPress={() => setEditing(true)} /> : null}
      </View>
      {editing ? (
        <View style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.tight }}>
            {HOURS_PRESETS.map((p) => (
              <Chip key={p.value} label={p.label} selected={hours.answer === p.value} onPress={() => set(p.value)} />
            ))}
          </View>
          <Text style={[type.caption, { color: colors.muted }]}>Or set when it opens and closes:</Text>
          <CustomHours startOpen initial={hours.answer} onSubmit={set} submitLabel={(from, to) => `Open ${from}:00, close ${to}:00`} />
          <Button label="Cancel" variant="outline" size="sm" onPress={() => setEditing(false)} />
        </View>
      ) : null}
    </Card>
  );
}

function OpenHourCard({ courtId }: { courtId: string }) {
  const openHour = useOpenHour(courtId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<OpenHour>(openHour ?? { weekday: 4, hour: 18 });

  return (
    <Card elevation="high" style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Text style={[type.label, { color: colors.text }]}>Open hour</Text>
          <Text style={[type.caption, { color: colors.muted }]}>{openHour ? openHourLabel(openHour) : 'Not set yet'}</Text>
        </View>
        {!editing ? (
          <Button
            label={openHour ? 'Change' : 'Set it'}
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
            {WEEKDAYS.map((w) => (
              <Chip key={w.day} label={w.label} selected={draft.weekday === w.day} onPress={() => setDraft({ ...draft, weekday: w.day })} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.lg }}>
            <Stepper label="−" accessibilityLabel="An hour earlier" onPress={() => setDraft({ ...draft, hour: Math.max(FIRST_HOUR, draft.hour - 1) })} />
            <Text style={[type.heading, { color: colors.text, minWidth: 70, textAlign: 'center' }]}>{draft.hour}:00</Text>
            <Stepper label="+" accessibilityLabel="An hour later" onPress={() => setDraft({ ...draft, hour: Math.min(LAST_HOUR, draft.hour + 1) })} />
          </View>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button label="Cancel" variant="outline" size="sm" style={{ flex: 1 }} onPress={() => setEditing(false)} />
            <Button
              label="Save"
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
  const me = useMe();
  const { pinned } = useSpotWall(courtId);
  const [text, setText] = useState('');
  const [done, setDone] = useState(false);

  return (
    <Card elevation="high" style={{ gap: space.snug }}>
      <Text nativeID="hostNote" style={[type.label, { color: colors.text }]}>
        Pin a note on the spot wall
      </Text>
      {pinned ? (
        <View style={{ backgroundColor: colors.orangeSoft, borderRadius: radius.sm, padding: space.md, gap: space.xs }}>
          <Text style={[type.tab, { color: colors.onOrangeSoft }]}>Pinned now, by {pinned.author.id === ME_ID ? 'you' : pinned.author.name}</Text>
          <Text style={[type.caption, { color: colors.text }]}>{pinned.text}</Text>
          <TextLink tone="light" label="Unpin" onPress={() => unpinNote(pinned.id)} />
        </View>
      ) : null}
      <TextInput
        aria-labelledby="hostNote"
        value={text}
        onChangeText={(v) => {
          setText(v);
          setDone(false);
        }}
        placeholder="Bringing spare paddles on Thursday…"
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
          {done ? 'Pinned. Everyone sees it on the spot page.' : ''}
        </Text>
        <Button
          label="Pin it"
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
      <Text style={[type.label, { color: colors.text }]}>New here this week</Text>
      {newcomers.length === 0 ? <Text style={[type.caption, { color: colors.muted }]}>No newcomers yet this week.</Text> : null}
      {newcomers.map(({ user, at }) => {
        const done = greeted.has(user.id);
        return (
          <View key={user.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.snug }}>
            <Avatar name={user.name} id={user.id} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={[type.chip, { color: colors.text }]}>{user.name}</Text>
              <Text style={[type.tab, { color: colors.muted }]}>First visit on {weekdayName.format(at)}</Text>
            </View>
            {/* TODO(backend): send the Servus as a notification to them. */}
            <Button
              label={done ? 'Servus sent' : 'Say Servus'}
              variant="orange"
              size="sm"
              disabled={done}
              // Greeted: the design's flat teal chip, at full strength rather than faded like a disabled button.
              depth={done ? 0 : undefined}
              style={done ? { backgroundColor: colors.liveSoft, opacity: 1 } : undefined}
              labelStyle={done ? { color: colors.onLiveSoft } : undefined}
              accessibilityLabel={done ? `Servus sent to ${user.name}` : `Say Servus to ${user.name}`}
              onPress={() => greet(courtId, user.id)}
            />
          </View>
        );
      })}
    </Card>
  );
}

function RepairReports({ courtId }: { courtId: string }) {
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
            <Text style={[type.eyebrow, { color: colors.onOrangeSoft }]}>Repair report to check</Text>
            <Text style={[type.label, { color: colors.text }]}>{r.text}</Text>
            <Text style={[type.caption, { color: colors.onOrangeSoft }]}>
              From {r.author.name}, {timeAgo(r.at, now)}. Confirm it so everyone knows it&apos;s real.
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {/* The design's flat ink and amber-outline buttons on the orange card. */}
            <Button
              label="Yes, it's broken"
              size="sm"
              depth={0}
              style={{ flex: 1, backgroundColor: colors.text }}
              onPress={() => reviewReport(r.id, true)}
            />
            <Button
              label="Looks fine"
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
