/**
 * Illustration pieces shared by several screens (welcome, home, nobody here
 * yet). All decorative and hidden from screen readers. Sizes scale from the
 * design's proportions.
 */
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { art, chunky, colors, insetShade } from '@/theme/tokens';

/** A ping-pong ball. */
export function Ball({ size = 34 }: { size?: number }) {
  const s = size / 34;
  return (
    <View
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.card,
        boxShadow: insetShade(-5 * s, -6 * s, art.ballShade),
      }}
    />
  );
}

/** A basketball with its seams. */
export function Basketball({ size = 70 }: { size?: number }) {
  const shade = size / 8.5;
  return (
    <View
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: art.basketball,
        boxShadow: insetShade(-shade, -shade * 1.3, art.basketballShade),
        overflow: 'hidden',
      }}
    >
      <Svg width={size} height={size} viewBox="0 0 132 132" fill="none">
        <Path d="M66 0v132M0 66h132M18 14c26 22 26 82 0 104M114 14c-26 22-26 82 0 104" stroke={art.basketballLines} strokeWidth={4} />
      </Svg>
    </View>
  );
}

/** A table-tennis paddle, head up. `width` is the head's width; the whole paddle is ~1.5× taller. */
export function Paddle({ width = 120 }: { width?: number }) {
  const s = width / 120;
  return (
    <View aria-hidden style={{ width, height: 178 * s }}>
      <View
        style={{
          position: 'absolute',
          left: 47 * s,
          top: 120 * s,
          width: 26 * s,
          height: 58 * s,
          borderTopLeftRadius: 8 * s,
          borderTopRightRadius: 8 * s,
          borderBottomLeftRadius: 13 * s,
          borderBottomRightRadius: 13 * s,
          backgroundColor: art.paddleHandle,
          boxShadow: insetShade(-6 * s, 0, art.paddleHandleShade),
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width,
          height: 128 * s,
          borderTopLeftRadius: 60 * s,
          borderTopRightRadius: 60 * s,
          borderBottomLeftRadius: 56 * s,
          borderBottomRightRadius: 56 * s,
          backgroundColor: colors.coral,
          boxShadow: insetShade(-12 * s, -14 * s, colors.coralDeep),
        }}
      />
    </View>
  );
}

/**
 * The teal ping-pong table seen from the front: top, centre line, net post.
 * `height` is the table top's thickness (62 on welcome, 50 on "nobody here").
 */
export function PingPongTable({ width = 302, height = 62 }: { width?: number; height?: number }) {
  const s = width / 302;
  const depth = Math.round(height * 0.23);
  const post = 88 * s;
  return (
    <View aria-hidden style={{ width, height: height + depth + post / 3 }}>
      <View
        style={{
          position: 'absolute',
          top: post / 5,
          width,
          height,
          borderRadius: 18 * s,
          backgroundColor: colors.mint,
          boxShadow: chunky(depth, colors.mintShadow),
        }}
      />
      <View style={{ position: 'absolute', top: post / 5 + height * 0.44, width, height: 5 * s, backgroundColor: colors.card }} />
      <View
        style={{
          position: 'absolute',
          left: width / 2 - 4 * s,
          top: 0,
          width: 8 * s,
          height: post,
          borderRadius: 4 * s,
          backgroundColor: colors.text,
        }}
      />
    </View>
  );
}
