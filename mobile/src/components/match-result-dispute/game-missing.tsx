import { Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Mascot } from '@/components/mascot/mascot';
import { Blink, PopIn } from '@/components/motion';
import { Screen } from '@/components/screen';
import { BackButton, ScreenHeader } from '@/components/screen-header';
import type { MissingGame } from '@/features/games/game-on';
import { t } from '@/features/i18n';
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
        title: t('missing.cancelledBy', { name: missing.opponentName }),
        text: t('missing.cancelledByText'),
      };
    case 'unreachable':
      return {
        title: t('missing.cantLoad'),
        text: t('missing.cantLoadText'),
      };
    case 'cancelled':
      return {
        title: t('missing.cancelled'),
        text: t('missing.cancelledText'),
      };
  }
}

function Joining({ onBack }: { onBack: () => void }) {
  return (
    <Screen tone="night">
      <BackButton label={t('common.back')} onPress={onBack} night />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg }}>
        <Mascot pose="think" size={KINDL_SIZE} />
        <Text
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          style={[type.title, { color: colors.inverse, textAlign: 'center' }]}
        >
          {t('missing.joining')}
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
      <ScreenHeader night backLabel={t('nav.backHome')} onBack={onHome} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md }}>
        <PopIn>
          <Mascot pose="think" size={KINDL_SIZE} />
        </PopIn>
        <Text accessibilityRole="header" style={[type.title, { color: colors.inverse, textAlign: 'center' }]}>
          {title}
        </Text>
        <Text style={[type.body, { color: colors.onNightMuted, textAlign: 'center' }]}>{text}</Text>
      </View>
      <Button label={t('nav.backHome')} variant="white" size="lg" onPress={onHome} />
    </Screen>
  );
}
