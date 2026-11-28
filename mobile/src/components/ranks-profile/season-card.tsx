import { Text, View } from 'react-native';

import { ProgressBar } from '@/components/progress-bar';
import { useSeason } from '@/features/coins/hooks';
import { chunky, colors, radius, space, type } from '@/theme/tokens';

/** "Season 1 · 12 days left" with the season's progress. */
export function SeasonCard() {
  const season = useSeason();
  const left = season.daysLeft === 1 ? '1 day left' : `${season.daysLeft} days left`;
  return (
    <View
      style={{
        backgroundColor: colors.card,
        borderRadius: radius.xl,
        borderCurve: 'continuous',
        paddingVertical: space.md,
        paddingHorizontal: space.lg,
        gap: space.sm,
        boxShadow: chunky(4, colors.line),
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md }}>
        <Text style={[type.label, { color: colors.text }]}>Season {season.number}</Text>
        <Text style={[type.chip, { color: colors.amber, fontVariant: ['tabular-nums'] }]}>{left}</Text>
      </View>
      <ProgressBar value={season.fraction} accessibilityLabel="Season progress" growIn />
    </View>
  );
}
