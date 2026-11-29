/**
 * Two Kindls playing table tennis, the ball flying over the net (design
 * "13 Game on", MatchKindl.dc.html). Drawn in the design's 342 x 200 space;
 * each moving part is its own SVG layer in an animated view, like `kindl.tsx`.
 * Stands still under reduced motion (`Animate`).
 */
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Rect } from 'react-native-svg';

import { Animate } from '@/components/motion';
import { useT } from '@/features/i18n';
import { colors } from '@/theme/tokens';

import { HIT_PIVOT, kindlColors, LeftArmDown, PlacedHead, RightArmHitting, Robe } from './kindl-parts';

const BOX = { width: 342, height: 200 } as const;
const RALLY_MS = 1500;
const BOB_MS = 750;
const BOB_LIFT = 4;
const HIT_DEGREES = 24;

/** Where each player stands: the left one as drawn, the right one mirrored. */
const PLAYERS = {
  left: { transform: 'translate(-8,40) scale(0.4)', place: (x: number, y: number) => ({ x: -8 + 0.4 * x, y: 40 + 0.4 * y }) },
  right: { transform: 'translate(350,40) scale(-0.4,0.4)', place: (x: number, y: number) => ({ x: 350 - 0.4 * x, y: 40 + 0.4 * y }) },
} as const;

/** The ball's path, in the design's px (cpRally). */
const BALL_START = { x: 114, y: 96 };
const BALL_PATH = [
  ['0%', 0, 0],
  ['14%', 57, -26],
  ['36%', 90, 38],
  ['50%', 114, 0],
  ['64%', 57, -26],
  ['86%', 24, 38],
  ['100%', 0, 0],
] as const;

export function KindlRally({ width }: { width: number }) {
  const t = useT();
  const scale = width / BOX.width;
  const height = BOX.height * scale;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('kindl.rallyA11y')}
      style={{ width, height }}
    >
      <Layer width={width} height={height}>
        <Ellipse cx={50} cy={180} rx={44} ry={6} fill={colors.nightSunken} />
        <Ellipse cx={292} cy={180} rx={44} ry={6} fill={colors.nightSunken} />
        <Rect x={124} y={148} width={6} height={32} rx={3} fill={kindlColors.navy} />
        <Rect x={212} y={148} width={6} height={32} rx={3} fill={kindlColors.navy} />
        <Rect x={108} y={140} width={126} height={10} rx={5} fill={colors.mint} />
        <Rect x={108} y={140} width={126} height={3} rx={1.5} fill={colors.inverse} />
        <Rect x={169} y={122} width={4} height={20} rx={2} fill={colors.inverse} />
      </Layer>
      <Player side="left" width={width} height={height} scale={scale} />
      <Player side="right" width={width} height={height} scale={scale} />
      <Animate
        loop
        duration={RALLY_MS}
        easing="linear"
        style={StyleSheet.absoluteFill}
        keyframes={Object.fromEntries(
          BALL_PATH.map(([at, x, y]) => [at, { transform: [{ translateX: x * scale }, { translateY: y * scale }] }]),
        )}
      >
        <Layer width={width} height={height}>
          <Circle cx={BALL_START.x} cy={BALL_START.y} r={6} fill={kindlColors.ball} />
        </Layer>
      </Animate>
    </View>
  );
}

function Player({ side, width, height, scale }: { side: 'left' | 'right'; width: number; height: number; scale: number }) {
  const player = PLAYERS[side];
  const pivot = player.place(HIT_PIVOT.x, HIT_PIVOT.y);
  // The right player is mirrored, so its swing turns the other way on screen.
  const swing = side === 'left'
    ? { '0%': -HIT_DEGREES, '12%': 0, '88%': 0, '100%': -HIT_DEGREES }
    : { '0%': 0, '38%': 0, '50%': HIT_DEGREES, '62%': 0, '100%': 0 };
  return (
    <Animate
      loop
      duration={BOB_MS}
      delay={side === 'left' ? 0 : BOB_MS / 2}
      style={StyleSheet.absoluteFill}
      keyframes={{
        '0%': { transform: [{ translateY: 0 }] },
        '50%': { transform: [{ translateY: -BOB_LIFT * scale }] },
        '100%': { transform: [{ translateY: 0 }] },
      }}
    >
      <Layer width={width} height={height}>
        <G transform={player.transform}>
          <Robe trim="stripe" />
          <LeftArmDown />
        </G>
      </Layer>
      <Animate
        loop
        duration={RALLY_MS}
        style={[StyleSheet.absoluteFill, { transformOrigin: [pivot.x * scale, pivot.y * scale, 0] }]}
        keyframes={Object.fromEntries(Object.entries(swing).map(([at, deg]) => [at, { transform: [{ rotate: `${deg}deg` }] }]))}
      >
        <Layer width={width} height={height}>
          <G transform={player.transform}>
            <RightArmHitting />
          </G>
        </Layer>
      </Animate>
      <Layer width={width} height={height}>
        <G transform={player.transform}>
          <PlacedHead expression="smile" headwear="none" />
        </G>
      </Layer>
    </Animate>
  );
}

function Layer({ width, height, children }: { width: number; height: number; children: ReactNode }) {
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${BOX.width} ${BOX.height}`} style={StyleSheet.absoluteFill}>
      {children}
    </Svg>
  );
}
