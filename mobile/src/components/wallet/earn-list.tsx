import { Text, View } from 'react-native';

import { Pill } from '@/components/pill';
import { COINS } from '@/features/coins/ledger';
import { QUESTS } from '@/features/coins/quests';
import { POINTS } from '@/features/points/rules';
import { chunky, colors, radius, space, type } from '@/theme/tokens';

type Reward = { text: string; kind: 'coins' | 'points' };
type Rule = { label: string; rewards: Reward[] };

const coins = (n: number): Reward => ({ text: `${n} coins`, kind: 'coins' });
const points = (text: string): Reward => ({ text, kind: 'points' });

/** "10, then 5, then 0": the weekly repeat rule, from the same numbers the scoring uses. */
const REPEAT = POINTS.repeatShare.map((share) => Math.round(POINTS.game * share)).join(', then ');
const questRewards = QUESTS.map((q) => q.reward);

/** Every number comes from the rules (coins/ledger.ts, points/rules.ts, coins/quests.ts), so the list can't drift. */
const RULES: Rule[] = [
  { label: 'Show up and check in', rewards: [coins(COINS.checkIn)] },
  { label: 'Play any game, friends included', rewards: [coins(COINS.gamePlayed)] },
  { label: 'First game with a new buddy', rewards: [coins(COINS.newBuddy), points(`${POINTS.newBuddy} points`)] },
  { label: 'Welcome a first-time visitor', rewards: [points(`${POINTS.welcome} points`)] },
  { label: "Visit a spot that's new to you", rewards: [coins(COINS.newSpot), points(`${POINTS.newSpot} points`)] },
  { label: 'Same buddy again this week', rewards: [points(REPEAT)] },
  {
    label: 'Finish a weekly quest',
    rewards: [{ text: `${Math.min(...questRewards)} to ${Math.max(...questRewards)} coins`, kind: 'coins' }],
  },
];

/** "How you earn": what gives coins and what gives community points. */
export function EarnList() {
  return (
    <View style={{ gap: space.sm }}>
      <Text accessibilityRole="header" style={[type.section, { fontSize: 18, color: colors.text }]}>
        How you earn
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
            accessibilityLabel={`${rule.label}: ${rule.rewards.map((r) => r.text).join(' and ')}`}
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
