import { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { Ball, Basketball, Paddle, PingPongTable } from '@/components/art';
import { Coin } from '@/components/coin-badge';
import { Icon } from '@/components/icon';
import { Bounce, Float, FloatTilt, Spin } from '@/components/motion';
import { FloorShadow } from '@/components/welcome-offline/floor-shadow';
import { colors } from '@/theme/tokens';

/** The illustration's frame in Main.dc.html. Everything inside is placed in these points, then scaled. */
const FRAME = { width: 390, height: 452 } as const;
/** Below this the scene gets too small to read; the welcome screen scrolls instead. */
const MIN_HEIGHT = 140;

const at = (left: number, top: number) => ({ position: 'absolute', left, top }) as const;

/**
 * The welcome scene: paddle, ball, basketball, coins and stars over a
 * ping-pong table. Fills the space it's given and scales uniformly to fit, so
 * the copy and buttons below always fit on short phones. Decorative.
 */
export function WelcomeArt({ style }: { style?: StyleProp<ViewStyle> }) {
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  const scale = box ? Math.min(box.width / FRAME.width, box.height / FRAME.height) : 0;

  return (
    <View
      aria-hidden
      pointerEvents="none"
      onLayout={(e) => setBox({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
      style={[{ flex: 1, minHeight: MIN_HEIGHT, alignItems: 'center', justifyContent: 'flex-end' }, style]}
    >
      {scale > 0 ? (
        <View style={{ width: FRAME.width * scale, height: FRAME.height * scale }}>
          <View style={{ width: FRAME.width, height: FRAME.height, transform: [{ scale }], transformOrigin: 'left top' }}>
            <Scene />
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** Main.dc.html, element by element, in the design's order (later ones draw on top). */
function Scene() {
  return (
    <>
      <Blob left={-70} top={-90} size={300} />
      <Blob left={230} top={190} size={220} />

      <Float distance={14} duration={4500} style={at(34, 74)}>
        <Coin size={58} />
      </Float>
      <Float distance={14} duration={5500} delay={-2000} style={at(310, 56)}>
        <Coin size={40} star={false} />
      </Float>
      <Spin style={at(84, 214)}>
        <Icon name="star" size={30} color={colors.lilac} />
      </Spin>
      <Spin style={at(306, 150)}>
        <Icon name="star" size={22} color={colors.mint} />
      </Spin>

      <Float distance={14} duration={5500} delay={-2000} style={at(196, 96)}>
        <Basketball size={132} />
      </Float>
      <FloatTilt distance={10} from={-8} to={-2} duration={6000} style={at(70, 122)}>
        <Paddle width={120} />
      </FloatTilt>
      <Bounce height={46} duration={1600} style={at(176, 268)}>
        <Ball size={34} />
      </Bounce>

      <View style={at(44, 300)}>
        <PingPongTable width={302} height={62} />
      </View>
      <View style={at(60, 388)}>
        <FloorShadow width={270} height={16} color={colors.nightSunken} />
      </View>
    </>
  );
}

/** The big lighter circles behind everything. */
function Blob({ left, top, size }: { left: number; top: number; size: number }) {
  return <View style={[at(left, top), { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.nightRaised }]} />;
}
