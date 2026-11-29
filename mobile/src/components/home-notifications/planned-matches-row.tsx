import { router } from 'expo-router';

import { IconTile } from '@/components/home-notifications/icon-tile';
import { ListRow } from '@/components/home-notifications/list-row';
import { isPlaying, isUpcoming, useCommunity, useNow } from '@/features/community/store';
import { plannedMatchesLine } from '@/features/home/home-cards';
import { useT } from '@/features/i18n';

/**
 * The way to the scheduled matches list (/matches), which has no design
 * screen. The design's Home has no place for it either, so it sits under the
 * quests to keep the list reachable.
 */
export function PlannedMatchesRow() {
  const t = useT();
  const { matches } = useCommunity();
  const now = useNow();
  let playing = 0;
  let open = 0;
  for (const m of matches) {
    if (!isUpcoming(m, now)) continue;
    if (isPlaying(m)) playing += 1;
    else open += 1;
  }
  return (
    <ListRow
      leading={<IconTile icon="clock" tone="primary" />}
      title={t('home.plannedMatches')}
      subtitle={plannedMatchesLine(playing, open)}
      accessibilityHint={t('home.plannedMatchesHint')}
      onPress={() => router.push('/matches')}
    />
  );
}
