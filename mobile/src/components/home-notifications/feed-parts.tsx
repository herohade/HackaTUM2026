import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { IconTile } from '@/components/home-notifications/icon-tile';
import { OsmCredit } from '@/components/match-result-dispute/osm-credit';
import { tap } from '@/components/tap';
import { notificationSettingsLine } from '@/features/home/home-feed';
import { useT } from '@/features/i18n';
import { markAllRead } from '@/features/notifications/store';
import { useSettings } from '@/features/profile/store';
import { colors, fonts, radius, space, touch, type } from '@/theme/tokens';

/** "Today" / "Earlier". */
export function FeedSectionTitle({ title }: { title: string }) {
  return (
    <Text accessibilityRole="header" style={[type.eyebrow, { color: colors.muted }]}>
      {title}
    </Text>
  );
}

/** Text button in the header; shown only while something is unread. */
export function MarkAllReadButton() {
  const t = useT();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tap();
        markAllRead();
      }}
      style={({ pressed }) => ({
        minHeight: touch,
        paddingHorizontal: space.md,
        borderRadius: radius.sm,
        justifyContent: 'center',
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Text style={[type.chip, { color: colors.primaryText }]}>{t('feed.markAllRead')}</Text>
    </Pressable>
  );
}

/**
 * Bottom line: which notifications are on, and the way to change them. The
 * design's "Quiet from 21:00 to 8:00" isn't shown: the app has no quiet hours.
 */
export function NotificationSettingsFooter() {
  const t = useT();
  const settings = useSettings();
  const line = notificationSettingsLine(settings);
  return (
    <View style={{ gap: space.sm }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${line} ${t('feed.changeInSettings')}`}
        onPress={() => {
          tap();
          router.push('/profile');
        }}
        style={({ pressed }) => ({ minHeight: touch, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
      >
        <Text style={[type.caption, { color: colors.muted, textAlign: 'center' }]}>
          {line} <Text style={{ fontFamily: fonts.bodyHeavy, color: colors.primaryDeep }}>{t('feed.changeInSettings')}</Text>
        </Text>
      </Pressable>
      {/* Feed rows name spots from OpenStreetMap. */}
      <OsmCredit />
    </View>
  );
}

/** Nothing in the feed yet: explain where notifications come from and point to the map. */
export function EmptyFeed() {
  const t = useT();
  return (
    <Card style={{ alignItems: 'center', paddingVertical: space.xl }}>
      <IconTile icon="bell" tone="primary" />
      <View style={{ gap: space.xs }}>
        <Text accessibilityRole="header" style={[type.subhead, { color: colors.text, textAlign: 'center' }]}>
          {t('feed.empty')}
        </Text>
        <Text style={[type.caption, { color: colors.muted, textAlign: 'center' }]}>
          {t('feed.emptyLine')}
        </Text>
      </View>
      <Button label={t('nav.openMap')} variant="primary" size="sm" onPress={() => router.navigate('/map')} />
    </Card>
  );
}
