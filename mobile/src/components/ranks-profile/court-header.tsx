import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { LiveDot } from '@/components/live-dot';
import { Pill, type PillTone } from '@/components/pill';
import { useHeldBy } from '@/features/coins/hooks';
import { ACCESS_OPTIONS, isOpenAt, type Access } from '@/features/community/facts';
import { openHourLabel } from '@/features/community/open-hours';
import { joinCommunity, leaveCommunity, useCourtCommunity, useCourtFacts, useNow, useOpenHour } from '@/features/community/store';
import { courtDetails, spotName } from '@/features/courts/format';
import type { Court } from '@/features/courts/osm';
import { SPORTS } from '@/features/courts/sports';
import { districtById } from '@/features/districts/districts';
import { useUserLocation } from '@/features/location/use-location';
import { colors, fonts, space, type } from '@/theme/tokens';

type Fact = { text: string; tone: 'good' | 'bad' | 'neutral' };

/** Also the "Who can play" answer under Court info on the court page. */
export const ACCESS_FACT: Record<Access, Fact> = {
  public: { text: 'Public', tone: 'good' },
  restricted: { text: 'Open at certain times', tone: 'neutral' },
  private: { text: 'Private', tone: 'bad' },
};

const FACT_TONE: Record<Fact['tone'], PillTone> = { good: 'primarySoft', bad: 'coralSoft', neutral: 'primarySoft' };

/** "Open now" / "Closed now"; nothing when we can't tell. The hours themselves are under Court info. */
function openNowFact(value: string, now: number): Fact | null {
  const open = isOpenAt(value, new Date(now));
  if (open === null) return null;
  return open ? { text: 'Open now', tone: 'good' } : { text: 'Closed now', tone: 'bad' };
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
  const openNow = facts.hours.answer ? openNowFact(facts.hours.answer, now) : null;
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
        {/* Calm: only what is known; "not known yet" is said once, under Court info. */}
        {access ? <FactPill fact={ACCESS_FACT[access]} /> : null}
        {openNow ? <FactPill fact={openNow} /> : null}
        {court.school ? <FactPill fact={{ text: 'School grounds', tone: 'neutral' }} /> : null}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ flex: 1, gap: space.xxs }}>
          <Text style={[type.label, { color: colors.text }]}>{membersTitle(memberCount)}</Text>
          <Text style={[type.caption, { color: colors.muted }]}>
            {isMember ? "You'll hear when someone starts playing." : 'Join to hear when someone starts playing.'}
          </Text>
        </View>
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
function membersTitle(count: number): string {
  if (count === 0) return 'No members yet';
  return `${count} ${count === 1 ? 'member' : 'members'}`;
}

/** The vote leader as an `Access`, or undefined when nobody (and OSM) knows. */
export function accessOf(value: string | undefined): Access | undefined {
  return ACCESS_OPTIONS.find((o) => o.value === value)?.value;
}
