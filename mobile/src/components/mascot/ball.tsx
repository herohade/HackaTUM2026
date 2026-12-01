/**
 * The Meetball ball: the orange ball with the white headband from the app icon,
 * as a full mascot. It is the app's own character, so a build can use it where
 * Kindl (after the Münchner Kindl) should not appear; see `mascot.tsx`.
 *
 * It is drawn in the same 300 x 350 box as Kindl, so a screen lays out the same
 * with either. The ball has no arms: a pose changes its face and how it moves.
 */
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { Animate } from '@/components/motion';
import { t, useT, type Key } from '@/features/i18n';
import { colors } from '@/theme/tokens';

import type { MascotPose, MascotProps } from './mascot';

const BOX = { width: 300, height: 350 } as const;

/** The icon's colours (mobile/assets/images/icon.png). */
const ballColors = {
  body: '#FF8A2B',
  shade: '#F2601D',
  shine: '#FFC98A',
  band: '#FFFFFF',
  bandShade: '#D9CCF5',
  ink: '#2A1458',
  paddle: '#E5484D',
  tableLeg: '#2A1458',
  rallyBall: '#FFFFFF',
} as const;

type Eyes = 'open' | 'wink' | 'joy' | 'sleepy';
type Move = { lift: number; duration: number } | null;

const POSES: Record<MascotPose, { label: Key; eyes: Eyes; move: Move; shadow: boolean }> = {
  hello: { label: 'ball.pose.default', eyes: 'open', move: { lift: 10, duration: 2600 }, shadow: true },
  point: { label: 'ball.pose.default', eyes: 'wink', move: { lift: 8, duration: 2400 }, shadow: true },
  jump: { label: 'ball.pose.joy', eyes: 'joy', move: { lift: 34, duration: 1500 }, shadow: true },
  wave: { label: 'ball.pose.default', eyes: 'open', move: { lift: 10, duration: 2600 }, shadow: true },
  cheer: { label: 'ball.pose.joy', eyes: 'joy', move: { lift: 24, duration: 1100 }, shadow: true },
  // The screen jumps the figure together with what it draws around it, and draws the shadow.
  joy: { label: 'ball.pose.joy', eyes: 'joy', move: null, shadow: false },
  think: { label: 'ball.pose.think', eyes: 'sleepy', move: { lift: 6, duration: 3200 }, shadow: true },
  paddle: { label: 'ball.pose.default', eyes: 'open', move: { lift: 10, duration: 2400 }, shadow: true },
  basketball: { label: 'ball.pose.default', eyes: 'open', move: { lift: 10, duration: 2400 }, shadow: true },
};

/** The ball, full figure, with the pose's idle animation. */
export function BallMascot({ pose, size, groundColor = colors.nightSunken }: MascotProps) {
  const spec = POSES[pose];
  const width = size;
  const height = (size * BOX.height) / BOX.width;
  const scale = size / BOX.width;
  const figure = (
    <Layer width={width} height={height} box={BOX}>
      <BallShapes eyes={spec.eyes} />
    </Layer>
  );
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t(spec.label)} style={{ width, height }}>
      {spec.shadow ? (
        <Layer width={width} height={height} box={BOX}>
          <Ellipse cx={150} cy={338} rx={86} ry={8} fill={groundColor} />
        </Layer>
      ) : null}
      {spec.move ? (
        <Animate
          loop
          duration={spec.move.duration}
          style={StyleSheet.absoluteFill}
          keyframes={{
            '0%': { transform: [{ translateY: 0 }] },
            '50%': { transform: [{ translateY: -spec.move.lift * scale }] },
            '100%': { transform: [{ translateY: 0 }] },
          }}
        >
          {figure}
        </Animate>
      ) : (
        <View style={StyleSheet.absoluteFill}>{figure}</View>
      )}
    </View>
  );
}

/** The ball itself: centre (150, 225), radius 105, looking right like the icon. */
function BallShapes({ eyes }: { eyes: Eyes }) {
  return (
    <G>
      {/* The headband's tails and knot sit behind the ball's left edge. */}
      <Path d="M44 204 Q16 180 2 192 Q18 204 40 214 Z" fill={ballColors.band} stroke={ballColors.ink} strokeWidth={5} strokeLinejoin="round" />
      <Path d="M44 216 Q18 228 8 250 Q30 242 48 224 Z" fill={ballColors.bandShade} stroke={ballColors.ink} strokeWidth={5} strokeLinejoin="round" />
      <Circle cx={150} cy={225} r={105} fill={ballColors.body} stroke={ballColors.ink} strokeWidth={6} />
      {/* A darker lower edge and a shine, as on the icon. */}
      <Path d="M57 262 A105 105 0 0 0 243 262 Q150 318 57 262 Z" fill={ballColors.shade} />
      <Ellipse cx={112} cy={158} rx={30} ry={15} fill={ballColors.shine} transform="rotate(-24 112 158)" />
      <Path
        d="M51 196 Q150 146 247 178 L253 204 Q150 176 47 224 Z"
        fill={ballColors.band}
        stroke={ballColors.ink}
        strokeWidth={5}
        strokeLinejoin="round"
      />
      <Circle cx={46} cy={210} r={13} fill={ballColors.band} stroke={ballColors.ink} strokeWidth={5} />
      <Face eyes={eyes} />
    </G>
  );
}

const EYE_LEFT = { x: 176, y: 240 };
const EYE_RIGHT = { x: 214, y: 238 };

function Face({ eyes }: { eyes: Eyes }) {
  const open = (at: { x: number; y: number }) => <Ellipse cx={at.x} cy={at.y} rx={8} ry={15} fill={ballColors.ink} />;
  const line = (d: string) => <Path d={d} fill="none" stroke={ballColors.ink} strokeWidth={7} strokeLinecap="round" />;
  /** Shut with joy: an arc that opens downwards. */
  const arc = (at: { x: number; y: number }) => line(`M${at.x - 11} ${at.y + 6} Q${at.x} ${at.y - 12} ${at.x + 11} ${at.y + 6}`);
  /** Half shut: a flat lid. */
  const lid = (at: { x: number; y: number }) => line(`M${at.x - 11} ${at.y} L${at.x + 11} ${at.y}`);
  switch (eyes) {
    case 'open':
      return (
        <G>
          {open(EYE_LEFT)}
          {open(EYE_RIGHT)}
        </G>
      );
    case 'wink':
      return (
        <G>
          {open(EYE_LEFT)}
          {arc(EYE_RIGHT)}
        </G>
      );
    case 'joy':
      return (
        <G>
          {arc(EYE_LEFT)}
          {arc(EYE_RIGHT)}
        </G>
      );
    case 'sleepy':
      return (
        <G>
          {lid(EYE_LEFT)}
          {lid(EYE_RIGHT)}
        </G>
      );
  }
}

// ---------- the rally on Game on ----------

/** Same box as Kindl's rally, so the screen keeps its layout. */
const RALLY_BOX = { width: 342, height: 200 } as const;
const RALLY_MS = 1500;
const BOB_MS = 750;
/** The same flight as in Kindl's rally: from the left player's side over the net and back. */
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

/** Two balls with paddles, a table and a ball flying back and forth. */
export function BallRally({ width }: { width: number }) {
  const t = useT();
  const scale = width / RALLY_BOX.width;
  const height = RALLY_BOX.height * scale;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t('ball.rallyA11y')} style={{ width, height }}>
      <Layer width={width} height={height} box={RALLY_BOX}>
        <Ellipse cx={50} cy={180} rx={44} ry={6} fill={colors.nightSunken} />
        <Ellipse cx={292} cy={180} rx={44} ry={6} fill={colors.nightSunken} />
        <Rect x={124} y={148} width={6} height={32} rx={3} fill={ballColors.tableLeg} />
        <Rect x={212} y={148} width={6} height={32} rx={3} fill={ballColors.tableLeg} />
        <Rect x={108} y={140} width={126} height={10} rx={5} fill={colors.mint} />
        <Rect x={108} y={140} width={126} height={3} rx={1.5} fill={colors.inverse} />
        <Rect x={169} y={122} width={4} height={20} rx={2} fill={colors.inverse} />
      </Layer>
      <RallyPlayer side="left" width={width} height={height} scale={scale} />
      <RallyPlayer side="right" width={width} height={height} scale={scale} />
      <Animate
        loop
        duration={RALLY_MS}
        easing="linear"
        style={StyleSheet.absoluteFill}
        keyframes={Object.fromEntries(
          BALL_PATH.map(([at, x, y]) => [at, { transform: [{ translateX: x * scale }, { translateY: y * scale }] }]),
        )}
      >
        <Layer width={width} height={height} box={RALLY_BOX}>
          <Circle cx={BALL_START.x} cy={BALL_START.y} r={6} fill={ballColors.rallyBall} />
        </Layer>
      </Animate>
    </View>
  );
}

function RallyPlayer({ side, width, height, scale }: { side: 'left' | 'right'; width: number; height: number; scale: number }) {
  // The figure at a third of its size, standing on the shadow; the right one is mirrored to face the table.
  const transform = side === 'left' ? 'translate(0,62) scale(0.34)' : 'translate(342,62) scale(-0.34,0.34)';
  return (
    <Animate
      loop
      duration={BOB_MS}
      delay={side === 'left' ? 0 : BOB_MS / 2}
      style={StyleSheet.absoluteFill}
      keyframes={{
        '0%': { transform: [{ translateY: 0 }] },
        '50%': { transform: [{ translateY: -4 * scale }] },
        '100%': { transform: [{ translateY: 0 }] },
      }}
    >
      <Layer width={width} height={height} box={RALLY_BOX}>
        <G transform={transform}>
          <BallShapes eyes="open" />
          {/* A paddle held out towards the table. */}
          <Rect x={248} y={196} width={14} height={44} rx={7} fill={ballColors.ink} transform="rotate(38 255 218)" />
          <Circle cx={282} cy={170} r={30} fill={ballColors.paddle} stroke={ballColors.ink} strokeWidth={5} />
        </G>
      </Layer>
    </Animate>
  );
}

function Layer({ width, height, box, children }: { width: number; height: number; box: { width: number; height: number }; children: ReactNode }) {
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${box.width} ${box.height}`} style={StyleSheet.absoluteFill}>
      {children}
    </Svg>
  );
}
