/**
 * Kindl, the Come Play mascot: a child in a navy and gold hood, after the
 * Münchner Kindl. Drawn from the mascot sheet (design: MascotKindl,
 * OnboardingKindl, MatchKindl); shapes live in `kindl-parts.tsx`.
 *
 * The idle loops (hop, wave, ball bounce) are the design's CSS animations and
 * stand still under reduced motion (`Animate` in `components/motion.tsx`).
 * Moving parts are separate SVG layers inside animated views, because a
 * rotation around a point of an SVG group is not animatable through
 * react-native-svg props; every layer shares the figure's viewBox, so it lines up.
 */
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { CSSAnimationKeyframes } from 'react-native-reanimated';
import Svg from 'react-native-svg';

import { Animate } from '@/components/motion';
import { colors } from '@/theme/tokens';

import {
  BODY_BOX,
  GroundShadow,
  HEAD_BOX,
  KindlHeadShapes,
  LeftArmJoy,
  LeftArmPaddleUp,
  LeftArmRaised,
  LeftArmTucked,
  LeftArmWithBook,
  LeftArmWithPaddle,
  MapPin,
  PaddleBall,
  PlacedHead,
  POINT_PIVOT,
  RightArmBasketball,
  RightArmJoy,
  RightArmPaddle,
  RightArmPointing,
  RightArmTossing,
  RightArmWaving,
  Robe,
  TOSSED_BALL,
  TossedBasketball,
  WAVE_PIVOT,
  type KindlExpression,
  type KindlHeadwear,
  type RobeTrim,
} from './kindl-parts';

export type { KindlExpression } from './kindl-parts';

/**
 * - `hello`: waving hello, the red book under the other arm (intro, step 1).
 * - `point`: winking and pointing at a map pin (intro, step 2).
 * - `jump`: jumping with a paddle up and a basketball tossed (intro, step 3).
 * - `wave`: hello, paddle in the other hand (Onboarding with Kindl).
 * - `cheer`: athlete in sweatband and bib, eyes shut with joy (coins earned, quest done).
 * - `joy`: jumping for joy with both hands up (12 Buddy found). Stands still
 *   and has no ground shadow: the screen jumps it together with its stars
 *   (`jumpKeyframes`) and draws a shadow that shrinks while Kindl is in the air.
 * - `think`: holding the paddle up with sleepy eyes, waiting for someone (empty spot).
 * - `paddle` / `basketball`: the mascot sheet's two hero poses.
 */
export type KindlPose = 'hello' | 'point' | 'jump' | 'wave' | 'cheer' | 'joy' | 'think' | 'paddle' | 'basketball';

/** How the whole figure moves. Lifts are in figure units (the figure is 300 wide). */
type BodyMotion =
  | { kind: 'hop'; lift: number; duration: number; peak: '40%' | '50%' }
  /** Rocks around its feet, ±degrees. */
  | { kind: 'sway'; degrees: number; duration: number }
  /** Squash, leap and land (the design's cpJump). */
  | { kind: 'jump'; lift: number; duration: number }
  /** The screen moves the figure, together with what it draws around it. */
  | { kind: 'still' };

/** An arm on its own layer, rotating back and forth around the shoulder. */
type Swing = { arm: () => ReactNode; pivot: { x: number; y: number }; degrees: number; duration: number };

/** Something Kindl plays with, on its own layer above the head. */
type Prop = {
  node: () => ReactNode;
  /** `bounce`: up and down. `toss`: up and spinning around `center`. */
  motion: 'still' | { kind: 'bounce'; lift: number; duration: number } | { kind: 'toss'; lift: number; spin: number; duration: number; center: { x: number; y: number } };
};

type PoseSpec = {
  label: string;
  expression: KindlExpression;
  headwear: KindlHeadwear;
  trim: RobeTrim;
  /** Null when the screen draws its own, animated shadow under the figure. */
  shadow: { rx: number; ry: number } | null;
  leftArm: () => ReactNode;
  /** Drawn on the body layer; null when the right arm is the `swing`. */
  rightArm: (() => ReactNode) | null;
  swing: Swing | null;
  prop: Prop | null;
  motion: BodyMotion;
};

/** The mascot sheet's hop (MascotKindl: 10 px on a 300 px figure, 2.4 s). */
const SHEET_HOP: BodyMotion = { kind: 'hop', lift: 10, duration: 2400, peak: '50%' };
const SHEET_SHADOW = { rx: 92, ry: 8 };
/** The design's wave: the arm swings up 16° and back every 0.9 s. */
const WAVE: Swing = { arm: () => <RightArmWaving />, pivot: WAVE_PIVOT, degrees: -16, duration: 900 };
/** The match ball rises 26 figure units every 0.7 s. */
const BALL_BOUNCE = { kind: 'bounce', lift: 26, duration: 700 } as const;

const POSES: Record<KindlPose, PoseSpec> = {
  hello: {
    label: 'Kindl, a child in a black and gold hood, waving hello',
    expression: 'grin',
    headwear: 'none',
    trim: 'stripe',
    shadow: SHEET_SHADOW,
    leftArm: () => <LeftArmWithBook />,
    rightArm: null,
    // The intro's wave is bigger and quicker than Onboarding's (cpWave: 6° to -18° in 0.8 s).
    swing: { ...WAVE, degrees: -24, duration: 800 },
    prop: null,
    // 8 px on the 250 px figure.
    motion: { kind: 'hop', lift: 9.6, duration: 2600, peak: '50%' },
  },
  point: {
    label: 'Kindl winking and pointing at a map pin',
    expression: 'wink',
    headwear: 'none',
    trim: 'stripe',
    shadow: SHEET_SHADOW,
    leftArm: () => <LeftArmTucked />,
    rightArm: null,
    swing: { arm: () => <RightArmPointing />, pivot: POINT_PIVOT, degrees: -10, duration: 1200 },
    prop: { node: () => <MapPin />, motion: { kind: 'bounce', lift: 22, duration: 1200 } },
    motion: { kind: 'sway', degrees: 4, duration: 2400 },
  },
  jump: {
    label: 'Kindl jumping with a paddle in one hand and tossing a basketball with the other',
    expression: 'cheer',
    headwear: 'none',
    trim: 'stripe',
    shadow: SHEET_SHADOW,
    leftArm: () => <LeftArmPaddleUp />,
    rightArm: () => <RightArmTossing />,
    swing: null,
    prop: { node: () => <TossedBasketball />, motion: { kind: 'toss', lift: 34, spin: 160, duration: 1500, center: { x: TOSSED_BALL.cx, y: TOSSED_BALL.cy } } },
    motion: { kind: 'jump', lift: 34, duration: 1500 },
  },
  wave: {
    label: 'Kindl, a child in a black and gold hood, waving and holding a table tennis paddle',
    expression: 'grin',
    headwear: 'none',
    trim: 'stripe',
    shadow: SHEET_SHADOW,
    leftArm: () => <LeftArmWithPaddle />,
    rightArm: null,
    swing: WAVE,
    prop: null,
    // 8 px on the 226 px figure.
    motion: { kind: 'hop', lift: 10.6, duration: 2600, peak: '50%' },
  },
  cheer: {
    label: 'Kindl in a sweatband and sports bib, cheering with a table tennis paddle',
    expression: 'cheer',
    headwear: 'sweatband',
    trim: 'bib',
    shadow: { rx: 80, ry: 7 },
    leftArm: () => <LeftArmRaised />,
    rightArm: () => <RightArmPaddle cuff="white" />,
    swing: null,
    prop: { node: () => <PaddleBall cx={282} cy={56} />, motion: BALL_BOUNCE },
    // 16 px on the 200 px figure.
    motion: { kind: 'hop', lift: 24, duration: 1100, peak: '40%' },
  },
  joy: {
    label: 'Kindl jumping for joy with both hands up',
    expression: 'cheer',
    headwear: 'none',
    trim: 'stripe',
    shadow: null,
    leftArm: () => <LeftArmJoy />,
    rightArm: () => <RightArmJoy />,
    swing: null,
    prop: null,
    motion: { kind: 'still' },
  },
  think: {
    label: 'Kindl waiting with sleepy eyes, holding a table tennis paddle',
    expression: 'sleepy',
    headwear: 'none',
    trim: 'stripe',
    shadow: SHEET_SHADOW,
    leftArm: () => <LeftArmWithBook />,
    rightArm: () => <RightArmPaddle cuff="gold" />,
    swing: null,
    prop: { node: () => <PaddleBall cx={286} cy={52} />, motion: 'still' },
    motion: SHEET_HOP,
  },
  paddle: {
    label: 'Kindl holding a table tennis paddle',
    expression: 'smile',
    headwear: 'none',
    trim: 'stripe',
    shadow: SHEET_SHADOW,
    leftArm: () => <LeftArmWithBook />,
    rightArm: () => <RightArmPaddle cuff="gold" />,
    swing: null,
    prop: { node: () => <PaddleBall cx={286} cy={52} />, motion: 'still' },
    motion: SHEET_HOP,
  },
  basketball: {
    label: 'Kindl holding a basketball',
    expression: 'smile',
    headwear: 'none',
    trim: 'stripe',
    shadow: SHEET_SHADOW,
    leftArm: () => <LeftArmWithBook />,
    rightArm: () => <RightArmBasketball />,
    swing: null,
    prop: null,
    motion: SHEET_HOP,
  },
};

type KindlProps = {
  pose: KindlPose;
  /** Width in px; the figure is 300 x 350, so the height is `size * 7 / 6`. */
  size: number;
  /**
   * The ground shadow: a darker tone of what Kindl stands on. Defaults to
   * `nightSunken` for the dark `night` screens; pass e.g. `colors.mintShadow` on teal.
   */
  groundColor?: string;
};

/** Kindl, full figure, with the pose's idle animation. */
export function Kindl({ pose, size, groundColor = colors.nightSunken }: KindlProps) {
  const spec = POSES[pose];
  const width = size;
  const height = (size * BODY_BOX.height) / BODY_BOX.width;
  const scale = size / BODY_BOX.width;

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={spec.label} style={{ width, height }}>
      {/* The shadow stays on the ground while the figure moves. */}
      {spec.shadow ? (
        <FigureLayer width={width} height={height}>
          <GroundShadow color={groundColor} rx={spec.shadow.rx} ry={spec.shadow.ry} />
        </FigureLayer>
      ) : null}
      <BodyMotionView motion={spec.motion} width={width} height={height} scale={scale}>
        <FigureLayer width={width} height={height}>
          <Robe trim={spec.trim} />
          {spec.leftArm()}
          {spec.rightArm ? spec.rightArm() : null}
        </FigureLayer>

        {spec.swing ? <SwingLayer swing={spec.swing} width={width} height={height} scale={scale} /> : null}

        <FigureLayer width={width} height={height}>
          <PlacedHead expression={spec.expression} headwear={spec.headwear} />
        </FigureLayer>

        {spec.prop ? <PropLayer prop={spec.prop} width={width} height={height} scale={scale} /> : null}
      </BodyMotionView>
    </View>
  );
}

type Layer = { width: number; height: number; scale: number };

/**
 * The design's cpJump: squash, leap `lift` px and land. Shared with screens
 * that jump Kindl together with what they draw around it.
 */
export function jumpKeyframes(lift: number): CSSAnimationKeyframes {
  return {
    '0%': { transform: [{ translateY: 0 }, { scaleX: 1 }, { scaleY: 1 }] },
    '12%': { transform: [{ translateY: 0 }, { scaleX: 1.06 }, { scaleY: 0.93 }] },
    '45%': { transform: [{ translateY: -lift }, { scaleX: 0.97 }, { scaleY: 1.05 }] },
    '80%': { transform: [{ translateY: 0 }, { scaleX: 1.03 }, { scaleY: 0.97 }] },
    '100%': { transform: [{ translateY: 0 }, { scaleX: 1 }, { scaleY: 1 }] },
  };
}

function BodyMotionView({ motion, width, height, scale, children }: Layer & { motion: BodyMotion; children: ReactNode }) {
  // Sway and jump pivot on the feet (the bottom centre of the figure).
  const feet = { transformOrigin: [width / 2, height, 0] as [number, number, number] };
  switch (motion.kind) {
    case 'still':
      return <View style={StyleSheet.absoluteFill}>{children}</View>;
    case 'hop':
      return (
        <Animate
          loop
          duration={motion.duration}
          style={StyleSheet.absoluteFill}
          keyframes={{
            '0%': { transform: [{ translateY: 0 }] },
            [motion.peak]: { transform: [{ translateY: -motion.lift * scale }] },
            '100%': { transform: [{ translateY: 0 }] },
          }}
        >
          {children}
        </Animate>
      );
    case 'sway':
      return (
        <Animate
          loop
          duration={motion.duration}
          style={[StyleSheet.absoluteFill, feet]}
          keyframes={{
            '0%': { transform: [{ rotate: `${-motion.degrees}deg` }] },
            '50%': { transform: [{ rotate: `${motion.degrees}deg` }] },
            '100%': { transform: [{ rotate: `${-motion.degrees}deg` }] },
          }}
        >
          {children}
        </Animate>
      );
    case 'jump':
      return (
        <Animate
          loop
          duration={motion.duration}
          style={[StyleSheet.absoluteFill, feet, { width, height }]}
          keyframes={jumpKeyframes(motion.lift * scale)}
        >
          {children}
        </Animate>
      );
  }
}

function SwingLayer({ swing, width, height, scale }: Layer & { swing: Swing }) {
  return (
    <Animate
      loop
      duration={swing.duration}
      style={[StyleSheet.absoluteFill, { transformOrigin: [swing.pivot.x * scale, swing.pivot.y * scale, 0] }]}
      keyframes={{
        '0%': { transform: [{ rotate: '0deg' }] },
        '50%': { transform: [{ rotate: `${swing.degrees}deg` }] },
        '100%': { transform: [{ rotate: '0deg' }] },
      }}
    >
      <FigureLayer width={width} height={height}>
        {swing.arm()}
      </FigureLayer>
    </Animate>
  );
}

/**
 * Props sit clear of the head and arms, so drawing them on top of the head
 * layer (the sheet draws the ball just before) changes nothing visible.
 */
function PropLayer({ prop, width, height, scale }: Layer & { prop: Prop }) {
  const drawn = (
    <FigureLayer width={width} height={height}>
      {prop.node()}
    </FigureLayer>
  );
  const { motion } = prop;
  if (motion === 'still') return drawn;
  if (motion.kind === 'bounce') {
    return (
      <Animate
        loop
        duration={motion.duration}
        style={StyleSheet.absoluteFill}
        keyframes={{
          '0%': { transform: [{ translateY: 0 }] },
          '50%': { transform: [{ translateY: -motion.lift * scale }] },
          '100%': { transform: [{ translateY: 0 }] },
        }}
      >
        {drawn}
      </Animate>
    );
  }
  return (
    <Animate
      loop
      duration={motion.duration}
      style={[StyleSheet.absoluteFill, { transformOrigin: [motion.center.x * scale, motion.center.y * scale, 0] }]}
      keyframes={{
        '0%': { transform: [{ translateY: 0 }, { rotate: '0deg' }] },
        '50%': { transform: [{ translateY: -motion.lift * scale }, { rotate: `${motion.spin}deg` }] },
        '100%': { transform: [{ translateY: 0 }, { rotate: '0deg' }] },
      }}
    >
      {drawn}
    </Animate>
  );
}

/** One SVG layer in the figure's 300 x 350 space, stacked over the others. */
function FigureLayer({ width, height, children }: { width: number; height: number; children: ReactNode }) {
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${BODY_BOX.width} ${BODY_BOX.height}`} style={StyleSheet.absoluteFill}>
      {children}
    </Svg>
  );
}

const HEAD_LABELS: Record<KindlExpression, string> = {
  smile: 'Kindl',
  grin: 'Kindl',
  wink: 'Kindl winking',
  cheer: 'Kindl cheering',
  sleepy: 'Kindl waiting with sleepy eyes',
  oops: 'Kindl looking surprised',
};

type KindlHeadProps = {
  /**
   * `cheer`: coins earned, quest done, a new buddy. `sleepy`: empty spot, looking
   * for a buddy. `oops`: offline, scores don't match, no location.
   */
  expression?: KindlExpression;
  size: number;
  /** Hide from screen readers when the name "Kindl" is already in text next to it (the chat avatar). */
  decorative?: boolean;
};

/** Kindl's head alone, still: avatars (48) and expression tiles (120). */
export function KindlHead({ expression = 'smile', size, decorative = false }: KindlHeadProps) {
  const a11y = decorative
    ? { 'aria-hidden': true as const }
    : { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: HEAD_LABELS[expression] };
  return (
    <View {...a11y} style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${HEAD_BOX} ${HEAD_BOX}`}>
        <KindlHeadShapes expression={expression} headwear="none" />
      </Svg>
    </View>
  );
}
