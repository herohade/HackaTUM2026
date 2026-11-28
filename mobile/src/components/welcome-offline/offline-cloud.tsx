import { View } from 'react-native';

import { Drift } from '@/components/motion';
import { FloorShadow } from '@/components/welcome-offline/floor-shadow';
import { colors } from '@/theme/tokens';

const at = (left: number, top: number) => ({ position: 'absolute', left, top }) as const;
const round = (size: number) => ({ width: size, height: size, borderRadius: size / 2 }) as const;

/**
 * The drifting cloud with a flat mouth from Offline.dc.html (170 pt tall,
 * centred). Points are the design's. Decorative.
 */
export function OfflineCloud() {
  return (
    <View
      aria-hidden
      style={{ height: 170, alignItems: 'center', paddingTop: 30 }}
    >
      <Drift distance={8} duration={5000}>
        <View style={{ width: 160, height: 100 }}>
          <View style={[at(0, 40), { width: 160, height: 60, borderRadius: 30, backgroundColor: colors.outline }]} />
          <View style={[at(22, 14), round(64), { backgroundColor: colors.outline }]} />
          <View style={[at(68, 0), round(76), { backgroundColor: colors.outline }]} />
          <View style={[at(48, 56), round(12), { backgroundColor: colors.text }]} />
          <View style={[at(100, 56), round(12), { backgroundColor: colors.text }]} />
          <View style={[at(68, 76), { width: 24, height: 6, borderRadius: 3, backgroundColor: colors.text }]} />
        </View>
      </Drift>
      <View style={{ marginTop: 20 }}>
        <FloorShadow width={230} height={14} color={colors.track} />
      </View>
    </View>
  );
}
