import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { LiveDot } from '@/components/live-dot';
import { Pill, type PillTone } from '@/components/pill';
import { useHeldBy } from '@/features/coins/hooks';
import { ACCESS_OPTIONS, hoursLabel, isOpenAt, type Access } from '@/features/community/facts';
import { openHourLabel } from '@/features/community/open-hours';
import { joinCommunity, leaveCommunity, useCourtCommunity, useCourtFacts, useNow, useOpenHour } from '@/features/community/store';
import { courtDetails, spotName } from '@/features/courts/format';
import type { Court } from '@/features/courts/osm';
import { SPORTS } from '@/features/courts/sports';
import { districtById } from '@/features/districts/districts';
import { useUserLocation } from '@/features/location/use-location';
import { colors, fonts, space, type } from '@/theme/tokens';

type Fact = { text: string; tone: 'good' | 'bad' | 'neutral' };

const ACCESS_FACT: Record<Access, Fact> = {
  public: { text: 'Public', tone: 'good' },
  restricted: { text: 'Open at certain times', tone: 'neutral' },
  private: { text: 'Private', tone: 'bad' },
};

const FACT_TONE: Record<Fact['tone'], PillTone> = { good: 'primarySoft', bad: 'coralSoft', neutral: 'primarySoft' };

/** "Open now: 8:00 until dark", or "Hours: …" when we can't tell. */
function hoursFact(value: string, now: number): Fact {
  const open = isOpenAt(value, new Date(now));
  const label = hoursLabel(value);
  if (open === true) return { text: `Open now: ${label}`, tone: 'good' };
  if (open === false) return { text: `Closed now: ${label}`, tone: 'bad' };
  return { text: `Hours: ${label}`, tone: 'neutral' };
}

function FactPill({ fact }: { fact: Fact }) {
  const leading = fact.tone === 'good' ? <Icon name="check" size={14} color={colors.primaryText} /> : undefined;
  return <Pill label={fact.text} tone={FACT_TONE[fact.tone]} leading={leading} />;
}

/** Name, distance, who's here, who holds it, what people say about access and hours, and "Join". */
export function CourtHeader({ court }: { court: Court }) {
  const location = useUserLocation();
  const { hereNow, memberCount, isMember } = useCourtCommunity(court.id);
  const facts = useCourtFacts(court);
  const held = useHeldBy(court.id);
  const openHour = useOpenHour(court.id);
  const now = useNow();
  const access = accessOf(facts.access.answer);
  const details = courtDetails(court, location);
  const subtitle = court.name ? `${SPORTS[court.sport].label} · ${details}` : details;

  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: space.md }}>
        <View style={{ flex: 1, gap: space.xxs }}>
          <Text accessibilityRole="header" style={[type.title, { color: colors.text }]} numberOfLines={2}>
            {spotName(court)}
          </Text>
          <Text style={[type.chip, { fontFamily: fonts.bodyBold, color: colors.muted }]}>{subtitle}</Text>
        </View>
        {hereNow.length > 0 ? <Pill label={`${hereNow.length} here now`} tone="live" round leading={<LiveDot size={8} still />} /> : null}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {held ? <Pill label={`Held by ${districtById(held.district).short}`} tone="primarySoft" /> : null}
        {openHour ? <Pill label={`Open hour ${openHourLabel(openHour)}`} tone="orangeSoft" /> : null}
        <FactPill fact={access ? ACCESS_FACT[access] : { text: 'Access unknown', tone: 'neutral' }} />
        {court.school ? <FactPill fact={{ text: 'On school grounds', tone: 'neutral' }} /> : null}
        {facts.hours.answer ? <FactPill fact={hoursFact(facts.hours.answer, now)} /> : null}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Text style={[type.caption, { color: colors.muted, flex: 1 }]}>{membersLine(memberCount, isMember)}</Text>
        <Button
          label={isMember ? 'Joined' : 'Join'}
          variant={isMember ? 'outline' : 'primary'}
          size="sm"
          accessibilityHint={isMember ? 'Leave this spot' : 'Hear when someone starts playing here'}
          onPress={() => (isMember ? leaveCommunity(court.id) : joinCommunity(court.id))}
        />
      </View>
    </View>
  );
}

/** Members hear about every check-in at the court. */
function membersLine(count: number, isMember: boolean): string {
  if (count === 0) return 'No members yet. Join to hear when someone starts playing here.';
  const members = `${count} ${count === 1 ? 'member' : 'members'}.`;
  return isMember ? `${members} You'll get a notification when someone checks in.` : `${members} Join to hear when someone starts playing.`;
}

/** The vote leader as an `Access`, or undefined when nobody (and OSM) knows. */
function accessOf(value: string | undefined): Access | undefined {
  return ACCESS_OPTIONS.find((o) => o.value === value)?.value;
}
