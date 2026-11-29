// Design "8 Notifications" (Notifications.dc.html): the in-app feed, newest first, split into Today and Earlier.
import { useCallback, useMemo, useState } from 'react';
import { SectionList, View } from 'react-native';

import { Toast } from '@/components/banner';
import { FeedEntry } from '@/components/home-notifications/feed-entry';
import {
  EmptyFeed,
  FeedSectionTitle,
  MarkAllReadButton,
  NotificationSettingsFooter,
} from '@/components/home-notifications/feed-parts';
import { SlideIn } from '@/components/motion';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { useMyLedger } from '@/features/coins/hooks';
import { useNow } from '@/features/community/store';
import { useCourts } from '@/features/courts/use-courts';
import { useT } from '@/features/i18n';
import type { FeedItem } from '@/features/notifications/feed';
import { useGroupedFeed, useUnreadCount } from '@/features/notifications/store';
import { space } from '@/theme/tokens';

/** The design slides the first three notifications in, 80 ms apart (cpIn). */
const ANIMATED_ITEMS = 3;
const STAGGER_MS = 80;

type Section = { key: string; title: string; data: FeedItem[] };

export default function NotificationsScreen() {
  const t = useT();
  const now = useNow();
  const { today, earlier } = useGroupedFeed(now);
  const unread = useUnreadCount();
  const ledger = useMyLedger();
  const { data: courts } = useCourts();
  const courtsById = useMemo(() => new Map((courts ?? []).map((c) => [c.id, c])), [courts]);
  const courtOf = useCallback((id: string) => courtsById.get(id), [courtsById]);
  const [message, setMessage] = useState<string | null>(null);
  const hideMessage = useCallback(() => setMessage(null), []);

  // Fixed when the screen opens, so items arriving later don't shift (and replay) the entrance.
  const [entranceOrder] = useState(
    () => new Map([...today, ...earlier].slice(0, ANIMATED_ITEMS).map((item, i) => [item.id, i])),
  );

  const sections: Section[] = [
    { key: 'today', title: t('day.today'), data: today },
    { key: 'earlier', title: t('feed.earlier'), data: earlier },
  ].filter((s) => s.data.length > 0);

  const renderItem = ({ item }: { item: FeedItem }) => {
    const entry = <FeedEntry item={item} now={now} courtOf={courtOf} ledger={ledger} onMessage={setMessage} />;
    const order = entranceOrder.get(item.id);
    if (order === undefined) return <View style={{ marginTop: space.md }}>{entry}</View>;
    return (
      <SlideIn distance={14} duration={400} delay={order * STAGGER_MS} style={{ marginTop: space.md }}>
        {entry}
      </SlideIn>
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <ScreenHeader title={t('feed.title')} backLabel={t('nav.backHome')} right={unread > 0 ? <MarkAllReadButton /> : null} />
        <SectionList
          style={{ flex: 1 }}
          sections={sections}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          renderSectionHeader={({ section }) => (
            <View style={{ marginTop: section.key === sections[0]?.key ? 0 : space.lg }}>
              <FeedSectionTitle title={section.title} />
            </View>
          )}
          stickySectionHeadersEnabled={false}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={EmptyFeed}
          ListFooterComponent={NotificationSettingsFooter}
          ListFooterComponentStyle={{ marginTop: 'auto', paddingTop: space.lg }}
          // flexGrow lets the footer sit at the bottom when the feed is short; the padding keeps the last shadow visible.
          contentContainerStyle={{ flexGrow: 1, paddingBottom: space.tight }}
        />
      </Screen>
      {message ? <Toast message={message} onHide={hideMessage} duration={4000} /> : null}
    </View>
  );
}
