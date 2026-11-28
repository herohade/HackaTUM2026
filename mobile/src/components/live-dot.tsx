import { View } from 'react-native';

import { Ripple } from '@/components/motion';
import { colors } from '@/theme/tokens';

/**
 * "People are here now": a teal dot with a pulse (cpPulse). Decorative; the
 * text next to it says how many. Pass `still` where several would be noisy.
 */
export function LiveDot({ size = 9, still = false }: { size?: number; still?: boolean }) {
  return (
    <View aria-hidden style={{ width: size, height: size }}>
      {still ? null : (
        <Ripple
          from={1}
          to={3.2}
          startOpacity={0.7}
          duration={1600}
          style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: colors.live }}
        />
      )}
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.live }} />
    </View>
  );
}
