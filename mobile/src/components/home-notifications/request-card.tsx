import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import type { Court } from '@/features/courts/osm';
import type { BuddyRequest } from '@/features/games/requests';
import { acceptRequest, declineRequest } from '@/features/games/store';
import { answerRefusalText, pendingRequestText } from '@/features/home/home-feed';
import { useT } from '@/features/i18n';
import { chunky, colors, radius, space, type } from '@/theme/tokens';

const AVATAR_SIZE = 46;

type Props = {
  request: BuddyRequest;
  court: Court | undefined;
  now: number;
  /** Toast text when the request closed before the answer got through. */
  onMessage: (text: string) => void;
};

/**
 * The purple card for a request you can still answer: "Jonas wants a game",
 * Accept / Not now. Accepting opens the match request screen, which then
 * shows "You're on!".
 */
export function RequestCard({ request, court, now, onMessage }: Props) {
  const t = useT();
  const text = pendingRequestText(request, court, now);
  const name = request.from.name;

  const accept = () => {
    const result = acceptRequest(request.id);
    if (!result.ok) {
      onMessage(answerRefusalText(result.reason));
      return;
    }
    router.push({ pathname: '/request/[id]', params: { id: request.id } });
  };

  const decline = () => {
    const result = declineRequest(request.id);
    if (!result.ok) onMessage(answerRefusalText(result.reason));
  };

  return (
    <View
      style={{
        backgroundColor: colors.primary,
        borderRadius: radius.xxl,
        borderCurve: 'continuous',
        paddingVertical: space.cozy,
        paddingHorizontal: space.lg,
        gap: space.md,
        boxShadow: chunky(5, colors.primaryShadow),
      }}
    >
      <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Avatar name={name} id={request.from.id} size={AVATAR_SIZE} />
        <View style={{ flex: 1 }}>
          <Text style={[type.label, { color: colors.inverse }]}>{text.title}</Text>
          <Text style={[type.caption, { color: colors.onNightMuted }]}>{text.subtitle}</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button
          label={t('request.accept')}
          variant="orange"
          size="sm"
          accessibilityHint={t('request.acceptHint', { name })}
          onPress={accept}
          depth={0}
          style={{ flex: 1, paddingHorizontal: space.sm }}
        />
        <Button label={t('request.notNow')} variant="outlineNight" size="sm" onPress={decline} style={{ flex: 1, paddingHorizontal: space.sm }} />
      </View>
    </View>
  );
}
