import { Text, View } from 'react-native';

import { Card } from '@/components/card';
import { Coin } from '@/components/coin-badge';
import { CoinDrop } from '@/components/motion';
import { Pill } from '@/components/pill';
import type { CoinLine } from '@/features/games/match-result';
import { colors, radius, space, type } from '@/theme/tokens';

const LINE_LABEL: Record<CoinLine['reason'], string> = {
  'check-in': 'Showed up',
  'new-spot': 'New spot',
  'new-buddy': 'New buddy',
  'game-played': 'Game played',
  'win-bonus': 'Win bonus',
};

/** The three coins drop in one after another (design: 0, .15 s, .3 s). */
const COIN_DELAYS = [0, 150, 300] as const;
const COIN_SIZE = 40;
const COIN_OVERLAP = -14;

/** "You earned +35 coins" with a tile per reason. */
export function CoinsEarned({ lines, total }: { lines: CoinLine[]; total: number }) {
  const spoken = [`You earned ${total} coins`, ...lines.map((l) => `${LINE_LABEL[l.reason]} ${l.amount}`)].join(', ');
  return (
    <Card tone="primary" style={{ borderRadius: radius.card, padding: space.roomy }}>
      <View accessible accessibilityLabel={spoken} style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
          <View style={{ flexShrink: 1 }}>
            <Text style={[type.eyebrow, { color: colors.onNightMuted }]}>You earned</Text>
            <Text style={[type.display, { color: colors.inverse, fontVariant: ['tabular-nums'] }]}>+{total} coins</Text>
          </View>
          <View style={{ flexDirection: 'row' }}>
            {COIN_DELAYS.map((delay, i) => (
              <CoinDrop key={delay} delay={delay} style={{ marginLeft: i === 0 ? 0 : COIN_OVERLAP }}>
                <Coin size={COIN_SIZE} star={false} ringColor={colors.primary} />
              </CoinDrop>
            ))}
          </View>
        </View>
        <Tiles lines={lines} />
      </View>
    </Card>
  );
}

/** Two tiles per row; an odd last tile keeps half the width, like a grid. */
function Tiles({ lines }: { lines: CoinLine[] }) {
  const rows: CoinLine[][] = [];
  for (let i = 0; i < lines.length; i += 2) rows.push(lines.slice(i, i + 2));
  return (
    <View style={{ gap: space.sm }}>
      {rows.map((row) => (
        <View key={row[0].reason} style={{ flexDirection: 'row', gap: space.sm }}>
          {row.map((line) => (
            <Pill
              key={line.reason}
              tone="primaryDeep"
              label={LINE_LABEL[line.reason]}
              trailing={`+${line.amount}`}
              style={{ flex: 1, minHeight: 36 }}
            />
          ))}
          {row.length === 1 ? <View style={{ flex: 1 }} /> : null}
        </View>
      ))}
    </View>
  );
}
