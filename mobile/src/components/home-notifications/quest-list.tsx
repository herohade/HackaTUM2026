import { Text, View } from 'react-native';

import { IconTile, type TileTone } from '@/components/home-notifications/icon-tile';
import type { IconName } from '@/components/icon';
import { ProgressRing } from '@/components/progress-ring';
import { useQuests } from '@/features/coins/hooks';
import { questTitle, type QuestId, type QuestProgress } from '@/features/coins/quests';
import { questCaption } from '@/features/home/home-cards';
import { useT } from '@/features/i18n';
import { colors, radius, shadow, space, type } from '@/theme/tokens';

/** Icon, tile and ring colour per quest, from the design. */
const LOOKS: Record<QuestId, { icon: IconName; tone: TileTone; ring: string }> = {
  'visit-spots': { icon: 'pin', tone: 'mint', ring: colors.teal },
  'new-buddies': { icon: 'users', tone: 'primary', ring: colors.primary },
  'open-hour': { icon: 'clock', tone: 'orange', ring: colors.orange },
};

/** "This week's quests" with your real progress (features/coins/quests.ts). */
export function QuestList() {
  const t = useT();
  const quests = useQuests();
  return (
    <View style={{ gap: space.snug }}>
      <Text accessibilityRole="header" style={[type.section, { color: colors.text }]}>
        {t('home.questsTitle')}
      </Text>
      {quests.map((q) => (
        <QuestRow key={q.id} quest={q} />
      ))}
    </View>
  );
}

function QuestRow({ quest }: { quest: QuestProgress }) {
  const t = useT();
  const look = LOOKS[quest.id];
  const title = questTitle(quest.id);
  const caption = questCaption(quest);
  const percent = Math.round(quest.fraction * 100);
  return (
    <View
      accessible
      accessibilityLabel={t('home.questA11y', { title, caption, percent })}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        backgroundColor: colors.card,
        borderRadius: radius.lg,
        borderCurve: 'continuous',
        paddingVertical: space.snug,
        paddingHorizontal: space.cozy,
        boxShadow: shadow.card,
      }}
    >
      <IconTile icon={look.icon} tone={look.tone} />
      <View style={{ flex: 1, gap: space.xxs }}>
        <Text style={[type.label, { color: colors.text }]}>{title}</Text>
        <Text style={[type.caption, { color: colors.muted }]}>{caption}</Text>
      </View>
      <ProgressRing value={quest.fraction} color={look.ring} />
    </View>
  );
}
