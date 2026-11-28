import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Kindl } from '@/components/kindl/kindl';
import { Blink, PopIn } from '@/components/motion';
import { Screen } from '@/components/screen';
import { BackButton, ScreenHeader } from '@/components/screen-header';
import type { MissingGame } from '@/features/games/game-on';
import { colors, space, type } from '@/theme/tokens';

const KINDL_SIZE = 168;
const DOT = 10;
/** The three loading dots light up one after another. */
const DOT_STAGGER_MS = 200;

type Props = { missing: MissingGame; onHome: () => void; onBack: () => void };

/**
 * Game on without a game (design "13 Game on"): still joining, or gone, with
 * who cancelled it when this phone knows. Night tone, like Game on itself.
 */
export function GameMissing({ missing, onHome, onBack }: Props) {
  if (missing.kind === 'joining') return <Joining onBack={onBack} />;
  return <Gone {...goneCopy(missing)} onHome={onHome} />;
}

function goneCopy(missing: Exclude<MissingGame, { kind: 'joining' }>): { title: string; text: string } {
  switch (missing.kind) {
    case 'cancelled-by-them':
      return {
        title: `${missing.opponentName} cancelled the game`,
        text: "It doesn't count for either of you. Check in at a court to find another buddy.",
      };
    case 'unreachable':
      return {
        title: "Can't load the game",
        text: "We can't reach the server right now. Check your connection; if your game is still on, Home takes you back to it.",
      };
    case 'cancelled':
      return {
        title: 'Game cancelled',
        text: "The game was cancelled, so it doesn't count for anyone. Check in at a court to find another buddy.",
      };
  }
}

function Joining({ onBack }: { onBack: () => void }) {
  return (
    <Screen tone="night">
      <BackButton label="Back" onPress={onBack} night />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg }}>
        <Kindl pose="think" size={KINDL_SIZE} />
        <Text
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          style={[type.title, { color: colors.inverse, textAlign: 'center' }]}
        >
          Joining the game…
        </Text>
        <LoadingDots />
      </View>
    </Screen>
  );
}

function LoadingDots() {
  return (
    <View importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', gap: space.sm }}>
      {[0, 1, 2].map((i) => (
        <Blink key={i} delay={i * DOT_STAGGER_MS}>
          <View style={{ width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: colors.inverse }} />
        </Blink>
      ))}
    </View>
  );
}

function Gone({ title, text, onHome }: { title: string; text: string; onHome: () => void }) {
  return (
    <Screen tone="night">
      <ScreenHeader night backLabel="Back to home" onBack={onHome} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md }}>
        <PopIn>
          <Kindl pose="think" size={KINDL_SIZE} />
        </PopIn>
        <Text accessibilityRole="header" style={[type.title, { color: colors.inverse, textAlign: 'center' }]}>
          {title}
        </Text>
        <Text style={[type.body, { color: colors.onNightMuted, textAlign: 'center' }]}>{text}</Text>
      </View>
      <Button label="Back to home" variant="white" size="lg" onPress={onHome} />
    </Screen>
  );
}
