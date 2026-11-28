import { Text, View } from 'react-native';

import type { User } from '@/features/community/types';
import { initialOf } from '@/features/profile/profile';
import { ME_ID } from '@/features/profile/store';
import { colors, space, type } from '@/theme/tokens';

/** You are lilac; everyone else gets one of these, fixed per person (the design's avatar palette). */
const OTHERS = [colors.mint, colors.orangeLight, colors.pink, colors.sky] as const;

export function avatarColor(userId: string): string {
  if (userId === ME_ID) return colors.lilac;
  let hash = 0;
  for (const ch of userId) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return OTHERS[Math.abs(hash) % OTHERS.length];
}

type Props = {
  name: string;
  /** Picks the colour; pass the user's id. */
  id: string;
  size?: number;
  /** White ring around it (big avatars, overlapping stacks). */
  ring?: boolean;
  /** Overrides the colour, e.g. gold for the podium's first place. */
  color?: string;
};

/** A round initial. Decorative: put the name in text next to it. */
/** The design's white ring is 4 pt at every size (podium 60, profile 64, stacks 32–36). */
const RING_WIDTH = 4;

export function Avatar({ name, id, size = 40, ring = false, color }: Props) {
  return (
    <View
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color ?? avatarColor(id),
        borderWidth: ring ? RING_WIDTH : 0,
        borderColor: colors.card,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={[type.heading, { color: colors.text, fontSize: Math.round(size * 0.42), lineHeight: Math.round(size * 0.5) }]}>
        {initialOf(name)}
      </Text>
    </View>
  );
}

/** Overlapping initials, e.g. the people at a court right now. */
export function Avatars({ users, max = 5, size = 36 }: { users: User[]; max?: number; size?: number }) {
  const shown = users.slice(0, max);
  const rest = users.length - shown.length;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {shown.map((u, i) => (
        <View key={u.id} style={{ marginLeft: i === 0 ? 0 : -size / 3.5 }}>
          <Avatar name={u.name} id={u.id} size={size} ring />
        </View>
      ))}
      {rest > 0 && <Text style={[type.caption, { color: colors.muted, marginLeft: space.sm }]}>+{rest}</Text>}
    </View>
  );
}
