// "Regulars" on the Home spot community page (design 14): this season's regulars as overlapping avatars and
// "and N more". The ranking itself is on the Ranks tab ("My spot", by community points); the old per-court
// leaderboard counted points of its own, so it isn't shown here (SCREENS.md: "the old Leaderboard goes").
import { Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { TextLink } from '@/components/welcome-offline/text-link';
import type { User } from '@/features/community/types';
import { colors, space, type } from '@/theme/tokens';

const SHOWN = 5;
const AVATAR = 46;

type Props = {
  regulars: User[];
  /** "See the ranks": only where Ranks' "My spot" is this spot, i.e. your home spot. */
  onSeeRanks?: () => void;
};

export function RegularsStrip({ regulars, onSeeRanks }: Props) {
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

      {onSeeRanks && regulars.length > 0 ? <TextLink tone="light" label="See the ranks" onPress={onSeeRanks} /> : null}
    </View>
  );
}
