/** Onboarding's segmented progress next to the back button ("Step 1 of 2"). */
import { View } from 'react-native';

import { useT } from '@/features/i18n';
import { colors, radius, space } from '@/theme/tokens';

const SEGMENT_HEIGHT = 8;

/** Sign up, then Pick your home spot. Kindl's intro sits between them and isn't a step. */
export const ONBOARDING_STEPS = 2;

export function StepProgress({ step, of = ONBOARDING_STEPS }: { step: number; of?: number }) {
  const t = useT();
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('intro.step', { step, total: of })}
      style={{ flex: 1, flexDirection: 'row', gap: space.tight }}
    >
      {Array.from({ length: of }, (_, i) => (
        <View
          key={i}
          style={{ flex: 1, height: SEGMENT_HEIGHT, borderRadius: radius.pill, backgroundColor: i < step ? colors.primary : colors.track }}
        />
      ))}
    </View>
  );
}
