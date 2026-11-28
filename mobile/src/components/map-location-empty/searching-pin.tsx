/**
 * "Location is off" illustration: a grey map pin wandering around looking for
 * you (cpSearch), its shadow, and an orange "?" badge. Decorative.
 */
import { Text, View } from 'react-native';
import Svg, { Ellipse } from 'react-native-svg';

import { Animate } from '@/components/motion';
import { art, chunky, colors, fonts, insetShade, type } from '@/theme/tokens';

const SEARCH_KEYFRAMES = {
  '0%': { transform: [{ translateX: 0 }, { translateY: 0 }] },
  '25%': { transform: [{ translateX: 14 }, { translateY: -8 }] },
  '50%': { transform: [{ translateX: 0 }, { translateY: -14 }] },
  '75%': { transform: [{ translateX: -14 }, { translateY: -8 }] },
  '100%': { transform: [{ translateX: 0 }, { translateY: 0 }] },
};

export function SearchingPin() {
  return (
    <View aria-hidden style={{ width: 150, height: 130 }}>
      <Svg width={150} height={130} style={{ position: 'absolute' }}>
        <Ellipse cx={75} cy={107} rx={50} ry={11} fill={colors.track} />
      </Svg>
      <Animate keyframes={SEARCH_KEYFRAMES} duration={3600} loop style={{ position: 'absolute', left: 43, top: 8, width: 64, height: 96 }}>
        <View
          style={{
            position: 'absolute',
            width: 64,
            height: 64,
            borderRadius: 32,
            backgroundColor: colors.outline,
            boxShadow: insetShade(-7, -8, art.pinShade),
          }}
        />
        <View
          style={{
            position: 'absolute',
            left: 21,
            top: 50,
            width: 22,
            height: 22,
            backgroundColor: colors.outline,
            transform: [{ rotate: '45deg' }],
          }}
        />
        <View style={{ position: 'absolute', left: 20, top: 20, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.card }} />
      </Animate>
      <View
        style={{
          position: 'absolute',
          left: 104,
          top: 2,
          width: 40,
          height: 40,
          borderRadius: 20,
          backgroundColor: colors.orange,
          boxShadow: chunky(4, colors.orangeShadow),
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text allowFontScaling={false} style={[type.heading, { fontFamily: fonts.headingBold, color: colors.text }]}>
          ?
        </Text>
      </View>
    </View>
  );
}
