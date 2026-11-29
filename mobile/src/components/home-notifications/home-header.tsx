import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { CoinBadge } from '@/components/coin-badge';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { useCoins } from '@/features/coins/hooks';
import { greeting } from '@/features/home/home-cards';
import { useT } from '@/features/i18n';
import { useUnreadCount } from '@/features/notifications/store';
import { isSignedIn } from '@/features/profile/profile';
import { ME_ID, useProfile } from '@/features/profile/store';
import { colors, fonts, space, touch, type } from '@/theme/tokens';

const AVATAR_SIZE = 40;

/** Top row of Home: you (to your profile), the bell with its unread dot, your coins. */
export function HomeHeader() {
  const t = useT();
  const profile = useProfile();
  const unread = useUnreadCount();
  const coins = useCoins();

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('home.yourProfile')}
        onPress={() => router.push('/profile')}
        style={({ pressed }) => ({
          flexShrink: 1,
          minHeight: touch,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.snug,
          opacity: pressed ? 0.75 : 1,
        })}
      >
        {isSignedIn(profile) ? <Avatar name={profile.name} id={ME_ID} size={AVATAR_SIZE} /> : <GuestAvatar />}
        <Text numberOfLines={1} style={[type.body, { flexShrink: 1, fontFamily: fonts.bodyBold, color: colors.muted }]}>
          {greeting(profile)}
        </Text>
      </Pressable>
      <IconButton
        icon="bell"
        size={touch}
        accessibilityLabel={unread > 0 ? t('home.notificationsUnread', { count: unread }) : t('feed.title')}
        badge={unread > 0}
        onPress={() => router.push('/notifications')}
        style={{ marginLeft: 'auto', marginRight: space.snug }}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('shop.price', { count: coins })}
        accessibilityHint={t('home.walletHint')}
        onPress={() => router.push('/wallet')}
        style={({ pressed }) => ({ minHeight: touch, justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}
      >
        <CoinBadge amount={coins} size="lg" />
      </Pressable>
    </View>
  );
}

/** Browsing without an account: no initial to show yet. */
function GuestAvatar() {
  return (
    <View
      aria-hidden
      style={{
        width: AVATAR_SIZE,
        height: AVATAR_SIZE,
        borderRadius: AVATAR_SIZE / 2,
        backgroundColor: colors.lilac,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name="user" size={20} color={colors.text} />
    </View>
  );
}
