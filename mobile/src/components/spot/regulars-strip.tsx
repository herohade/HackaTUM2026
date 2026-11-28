// "Regulars" on the Home spot community page (design 14): this season's regulars as overlapping avatars and
// "and N more". "See the ranking" opens this month's regulars ranking (the existing Leaderboard).
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Leaderboard } from '@/components/leaderboard';
import { TextLink } from '@/components/welcome-offline/text-link';
import type { Standing } from '@/features/community/leaderboard';
import type { User } from '@/features/community/types';
import { colors, space, type } from '@/theme/tokens';

const SHOWN = 5;
const AVATAR = 46;
/** This month's ranking: top 3 first, everyone on "Show all". */
const TOP_REGULARS = 3;
const ALL_REGULARS = 50;

export function RegularsStrip({ regulars, standings }: { regulars: User[]; standings: Standing[] }) {
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const shown = regulars.slice(0, SHOWN);
  const more = regulars.length - shown.length;

  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <Text accessibilityRole="header" style={[type.section, { color: colors.text, fontSize: 18 }]}>
          Regulars
        </Text>
        <Text style={[type.caption, { color: colors.muted, fontFamily: type.chip.fontFamily }]}>
          {regulars.length === 0 ? 'None yet this season' : `${regulars.length} this season`}
        </Text>
      </View>

      {regulars.length === 0 ? (
        <Text style={[type.body, { color: colors.body }]}>Play a game here and you&apos;re the first.</Text>
      ) : (
        <View
          accessible
          accessibilityLabel={`${shown.map((u) => u.name).join(', ')}${more > 0 ? ` and ${more} more` : ''}`}
          style={{ flexDirection: 'row', alignItems: 'center' }}
        >
          {shown.map((u, i) => (
            <View
              key={u.id}
              style={{ marginLeft: i === 0 ? 0 : -8, borderRadius: AVATAR / 2, borderWidth: 3, borderColor: colors.bg }}
            >
              <Avatar name={u.name} id={u.id} size={AVATAR - 6} />
            </View>
          ))}
          {more > 0 ? (
            <Text style={[type.chip, { color: colors.body, marginLeft: space.snug }]}>and {more} more</Text>
          ) : null}
        </View>
      )}

      {standings.length > 0 ? (
        <TextLink tone="light" label={open ? 'Hide the ranking' : "See this month's ranking"} onPress={() => setOpen((v) => !v)} />
      ) : null}
      {open ? (
        <View style={{ gap: space.sm }}>
          <Leaderboard standings={standings} limit={all ? ALL_REGULARS : TOP_REGULARS} />
          {standings.length > TOP_REGULARS ? (
            <TextLink tone="light" label={all ? `Top ${TOP_REGULARS}` : 'Show all'} onPress={() => setAll((v) => !v)} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
