// The two tiles under the header (design 14): the weekly open hour and the spot's host. A host's own tile
// opens Host tools.
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Icon } from '@/components/icon';
import { tap } from '@/components/tap';
import type { OpenHour } from '@/features/community/open-hours';
import type { User } from '@/features/community/types';
import { colors, radius, shadow, space, type } from '@/theme/tokens';

const shortWeekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });

/** "Thu 18:00" */
function shortOpenHour(oh: OpenHour): string {
  // 2023-01-01 was a Sunday, so day 1 + weekday gives that weekday.
  return `${shortWeekday.format(new Date(2023, 0, 1 + oh.weekday))} ${oh.hour}:00`;
}

const tile = {
  flex: 1,
  minHeight: 64,
  borderRadius: radius.lg,
  borderCurve: 'continuous' as const,
  backgroundColor: colors.card,
  paddingVertical: space.md,
  paddingHorizontal: space.cozy,
  boxShadow: shadow.card,
};

type Props = {
  courtId: string;
  openHour: OpenHour | undefined;
  /** This season's first host; undefined when nobody hosts yet. */
  host: User | undefined;
  iAmHost: boolean;
};

export function SpotTiles({ courtId, openHour, host, iAmHost }: Props) {
  const openHostTools = () => {
    tap();
    router.push({ pathname: '/host-tools/[id]', params: { id: courtId } });
  };

  return (
    <View style={{ flexDirection: 'row', gap: space.snug }}>
      <View style={[tile, { gap: space.xxs }]}>
        <Text style={[type.tab, { color: colors.muted }]}>Open hour</Text>
        <Text style={[type.stat, { color: colors.text, fontSize: 18 }]}>{openHour ? shortOpenHour(openHour) : 'Not set yet'}</Text>
      </View>

      {iAmHost ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="You're a host. Open host tools"
          onPress={openHostTools}
          style={({ pressed }) => [tile, { flexDirection: 'row', alignItems: 'center', gap: space.snug, opacity: pressed ? 0.8 : 1 }]}
        >
          <View style={{ flex: 1 }}>
            <Text style={[type.tab, { color: colors.muted }]}>You&apos;re a host</Text>
            <Text style={[type.label, { color: colors.primaryText }]}>Host tools</Text>
          </View>
          <Icon name="crown" size={22} color={colors.primaryDeep} />
        </Pressable>
      ) : (
        <View style={[tile, { flexDirection: 'row', alignItems: 'center', gap: space.snug }]}>
          {host ? <Avatar name={host.name} id={host.id} size={38} /> : null}
          <View style={{ flex: 1 }}>
            <Text style={[type.tab, { color: colors.muted }]}>Host</Text>
            <Text style={[type.label, { color: colors.text }]} numberOfLines={1}>
              {host ? host.name : 'Nobody yet'}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}
