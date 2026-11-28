import { Text, useWindowDimensions, View } from 'react-native';

import { Avatar, avatarColor } from '@/components/avatar';
import { Ripple, Wobble } from '@/components/motion';
import { MAX_CONTENT_WIDTH } from '@/components/screen';
import type { User } from '@/features/community/types';
import { chunky, colors, fonts, radius, space, type } from '@/theme/tokens';

const AVATAR_MAX = 112;
const AVATAR_MIN = 72;
const VS_SIZE = 54;
const COLUMN_GAP = space.roomy;

type Player = { user: User; name: string; tag?: string };

/** "You vs Lena": two big avatars with a ripple and the wobbling VS between them. */
export function Versus({ me, them }: { me: Player; them: Player }) {
  const size = useAvatarSize();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: COLUMN_GAP, paddingVertical: space.snug }}>
      <PlayerColumn player={me} size={size} />
      <Wobble degrees={6} duration={1200} style={{ marginBottom: space.xxl + space.xl }}>
        <View
          aria-hidden
          style={{
            width: VS_SIZE,
            height: VS_SIZE,
            borderRadius: radius.lg,
            borderCurve: 'continuous',
            backgroundColor: colors.orange,
            boxShadow: chunky(5, colors.orangeShadow),
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={[type.cta, { fontFamily: fonts.headingBold, color: colors.text }]}>VS</Text>
        </View>
      </Wobble>
      <PlayerColumn player={them} size={size} />
    </View>
  );
}

/** 112 pt like the design, smaller on narrow phones so the row never overflows. */
function useAvatarSize(): number {
  const { width } = useWindowDimensions();
  const content = Math.min(width, MAX_CONTENT_WIDTH) - 2 * space.xl;
  const fits = Math.floor((content - VS_SIZE - 2 * COLUMN_GAP) / 2);
  return Math.max(AVATAR_MIN, Math.min(AVATAR_MAX, fits));
}

function PlayerColumn({ player, size }: { player: Player; size: number }) {
  const label = player.tag ? `${player.name}, ${player.tag}` : player.name;
  return (
    <View accessible accessibilityLabel={label} style={{ alignItems: 'center', gap: space.snug }}>
      <View style={{ width: size, height: size }}>
        <Ripple
          style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: avatarColor(player.user.id) }}
        />
        <Avatar name={player.user.name} id={player.user.id} size={size} ring />
      </View>
      <Text style={[type.button, { color: colors.inverse }]}>{player.name}</Text>
      {player.tag ? <Text style={[type.caption, { color: colors.onNightMuted }]}>{player.tag}</Text> : null}
    </View>
  );
}
