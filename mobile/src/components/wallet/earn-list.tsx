import { Text, View } from 'react-native';

import { Pill } from '@/components/pill';
import { COINS } from '@/features/coins/ledger';
import { QUESTS } from '@/features/coins/quests';
import { listJoin, type T, useT } from '@/features/i18n';
import { POINTS } from '@/features/points/rules';
import { chunky, colors, radius, space, type } from '@/theme/tokens';

type Reward = { text: string; kind: 'coins' | 'points' };
type Rule = { label: string; rewards: Reward[] };

const coins = (t: T, n: number): Reward => ({ text: t('shop.price', { count: n }), kind: 'coins' });
const points = (t: T, n: number): Reward => ({ text: t('wallet.points', { count: n }), kind: 'points' });

/** "10, then 5, then 0": the weekly repeat rule, from the same numbers the scoring uses. */
const REPEAT = POINTS.repeatShare.map((share) => Math.round(POINTS.game * share));
const questRewards = QUESTS.map((q) => q.reward);

/** Every number comes from the rules (coins/ledger.ts, points/rules.ts, coins/quests.ts), so the list can't drift. */
const rulesOf = (t: T): Rule[] => [
  { label: t('earn.checkIn'), rewards: [coins(t, COINS.checkIn)] },
  { label: t('earn.anyGame'), rewards: [coins(t, COINS.gamePlayed)] },
  { label: t('earn.newBuddy'), rewards: [coins(t, COINS.newBuddy), points(t, POINTS.newBuddy)] },
  { label: t('earn.welcome'), rewards: [points(t, POINTS.welcome)] },
  { label: t('earn.newSpot'), rewards: [coins(t, COINS.newSpot), points(t, POINTS.newSpot)] },
  { label: t('earn.sameBuddy'), rewards: [{ text: REPEAT.join(t('earn.then')), kind: 'points' }] },
  {
    label: t('earn.quest'),
    rewards: [{ text: t('earn.questRange', { min: Math.min(...questRewards), max: Math.max(...questRewards) }), kind: 'coins' }],
  },
];

/** "How you earn": what gives coins and what gives community points. */
export function EarnList() {
  const t = useT();
  const RULES = rulesOf(t);
  return (
    <View style={{ gap: space.sm }}>
      <Text accessibilityRole="header" style={[type.section, { fontSize: 18, color: colors.text }]}>
        {t('earn.title')}
      </Text>
      <View
        style={{
          borderRadius: radius.xl,
          borderCurve: 'continuous',
          backgroundColor: colors.card,
          boxShadow: chunky(4, colors.line),
          paddingHorizontal: space.cozy,
          paddingVertical: space.xs,
        }}
      >
        {RULES.map((rule, i) => (
          <View
            key={rule.label}
            accessible
            accessibilityLabel={`${rule.label}: ${listJoin(rule.rewards.map((r) => r.text))}`}
            style={{
              minHeight: 44,
              paddingVertical: space.xs,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: space.sm,
              borderBottomWidth: i === RULES.length - 1 ? 0 : 2,
              borderBottomColor: colors.divider,
            }}
          >
            <Text style={[type.chip, { flexShrink: 1, color: colors.text }]}>{rule.label}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: space.xs, flexShrink: 0, maxWidth: '55%' }}>
              {rule.rewards.map((r) => (
                <Pill key={r.text} label={r.text} tone={r.kind === 'coins' ? 'orangeSoft' : 'primarySoft'} style={{ minHeight: 28, paddingHorizontal: space.snug }} />
              ))}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}
