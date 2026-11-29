// Who's at the spot right now, above "Check in" on the Home spot community page: their avatars, or
// "Nobody here right now". The header's pill only gives the count.
import { Text, View } from 'react-native';

import { Avatars } from '@/components/avatar';
import { LiveDot } from '@/components/live-dot';
import type { CheckIn } from '@/features/community/types';
import { t } from '@/features/i18n';
import { ME_ID } from '@/features/profile/store';
import { colors, space, type } from '@/theme/tokens';

const SHOWN = 4;

/** `hereNow`: the court's active check-ins, yours included (useCourtCommunity). */
export function HereNow({ hereNow }: { hereNow: CheckIn[] }) {
  const others = hereNow.filter((c) => c.user.id !== ME_ID);
  // Hidden check-ins still count, but nobody sees who they are.
  const visible = others.filter((c) => !c.hidden).map((c) => c.user);
  const imHere = others.length < hereNow.length;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1 }}>
        {others.length > 0 ? <LiveDot /> : null}
        <Text style={[type.label, { color: colors.text, flexShrink: 1 }]}>{hereLine(others.length, imHere)}</Text>
      </View>
      {visible.length > 0 ? <Avatars users={visible} max={SHOWN} size={32} /> : null}
    </View>
  );
}

function hereLine(others: number, imHere: boolean): string {
  if (others === 0) return imHere ? t('spot.nobodyElse') : t('spot.nobodyHere');
  return t('spot.peopleHere', { count: others });
}
