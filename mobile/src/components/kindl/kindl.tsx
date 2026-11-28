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
import Svg from 'react-native-svg';

import { Animate } from '@/components/motion';
import { colors } from '@/theme/tokens';

import {
  BODY_BOX,
  GroundShadow,
  HEAD_BOX,
  KindlHeadShapes,
  LeftArmRaised,
  LeftArmWithBook,
  LeftArmWithPaddle,
  PaddleBall,
  PlacedHead,
  RightArmBasketball,
  RightArmPaddle,
  RightArmWaving,
  Robe,
  WAVE_PIVOT,
  type KindlExpression,
  type KindlHeadwear,
  type RobeTrim,
} from './kindl-parts';

export type { KindlExpression } from './kindl-parts';

/**
 * - `wave`: hello, paddle in the other hand (Onboarding with Kindl).
 * - `cheer`: athlete in sweatband and bib, eyes shut with joy (Buddy found; coins earned, quest done).
 * - `think`: holding the paddle up with sleepy eyes, waiting for someone (empty spot).
 * - `paddle` / `basketball`: the mascot sheet's two hero poses.
 */
export type KindlPose = 'wave' | 'cheer' | 'think' | 'paddle' | 'basketball';

type Hop = {
  /** Lift in screen px at the design's width, scaled with `size`. */
  lift: number;
  designWidth: number;
  duration: number;
  /** Keyframe of the highest point (the jump peaks early, the hop in the middle). */
  peak: '40%' | '50%';
};

type PoseSpec = {
  label: string;
  expression: KindlExpression;
  headwear: KindlHeadwear;
  trim: RobeTrim;
  shadow: { rx: number; ry: number };
  leftArm: () => ReactNode;
  /** Drawn on the body layer; `wave` draws its right arm on its own rotating layer. */
  rightArm: (() => ReactNode) | 'waving';
  ball: { cx: number; cy: number; motion: 'still' | 'bounce' } | null;
  hop: Hop;
};

/** The mascot sheet's hop (MascotKindl: 10 px on a 300 px figure, 2.4 s). */
const SHEET_HOP: Hop = { lift: 10, designWidth: 300, duration: 2400, peak: '50%' };
const SHEET_SHADOW = { rx: 92, ry: 8 };

const POSES: Record<KindlPose, PoseSpec> = {
  wave: {
    label: 'Kindl, a child in a black and gold hood, waving and holding a table tennis paddle',
    expression: 'grin',
    headwear: 'none',
    trim: 'stripe',
    shadow: SHEET_SHADOW,
    leftArm: () => <LeftArmWithPaddle />,
    rightArm: 'waving',
    ball: null,
    hop: { lift: 8, designWidth: 226, duration: 2600, peak: '50%' },
  },
  cheer: {
    label: 'Kindl in a sweatband and sports bib, cheering with a table tennis paddle',
    expression: 'cheer',
    headwear: 'sweatband',
    trim: 'bib',
    shadow: { rx: 80, ry: 7 },
    leftArm: () => <LeftArmRaised />,
    rightArm: () => <RightArmPaddle cuff="white" />,
    ball: { cx: 282, cy: 56, motion: 'bounce' },
    hop: { lift: 16, designWidth: 200, duration: 1100, peak: '40%' },
  },
  think: {
    label: 'Kindl waiting with sleepy eyes, holding a table tennis paddle',
    expression: 'sleepy',
    headwear: 'none',
    trim: 'stripe',
    shadow: SHEET_SHADOW,
    leftArm: () => <LeftArmWithBook />,
    rightArm: () => <RightArmPaddle cuff="gold" />,
    ball: { cx: 286, cy: 52, motion: 'still' },
    hop: SHEET_HOP,
  },
  paddle: {
    label: 'Kindl holding a table tennis paddle',
    expression: 'smile',
    headwear: 'none',
    trim: 'stripe',
    shadow: SHEET_SHADOW,
    leftArm: () => <LeftArmWithBook />,
    rightArm: () => <RightArmPaddle cuff="gold" />,
    ball: { cx: 286, cy: 52, motion: 'still' },
    hop: SHEET_HOP,
  },
  basketball: {
    label: 'Kindl holding a basketball',
    expression: 'smile',
    headwear: 'none',
    trim: 'stripe',
    shadow: SHEET_SHADOW,
    leftArm: () => <LeftArmWithBook />,
    rightArm: () => <RightArmBasketball />,
    ball: null,
    hop: SHEET_HOP,
  },
};

/** The design's wave: the arm swings up 16° and back every 0.9 s. */
const WAVE_DEGREES = 16;
const WAVE_MS = 900;
/** The match ball rises 26 figure units every 0.7 s. */
const BALL_LIFT = 26;
const BALL_MS = 700;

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
  const lift = (spec.hop.lift * size) / spec.hop.designWidth;

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={spec.label} style={{ width, height }}>
      <Animate
        loop
        duration={spec.hop.duration}
        style={StyleSheet.absoluteFill}
        keyframes={{
          '0%': { transform: [{ translateY: 0 }] },
          [spec.hop.peak]: { transform: [{ translateY: -lift }] },
          '100%': { transform: [{ translateY: 0 }] },
        }}
      >
        <FigureLayer width={width} height={height}>
          <GroundShadow color={groundColor} rx={spec.shadow.rx} ry={spec.shadow.ry} />
          <Robe trim={spec.trim} />
          {spec.leftArm()}
          {spec.rightArm === 'waving' ? null : spec.rightArm()}
        </FigureLayer>

        {spec.rightArm === 'waving' ? (
          <Animate
            loop
            duration={WAVE_MS}
            style={[StyleSheet.absoluteFill, { transformOrigin: [WAVE_PIVOT.x * scale, WAVE_PIVOT.y * scale, 0] }]}
            keyframes={{
              '0%': { transform: [{ rotate: '0deg' }] },
              '50%': { transform: [{ rotate: `${-WAVE_DEGREES}deg` }] },
              '100%': { transform: [{ rotate: '0deg' }] },
            }}
          >
            <FigureLayer width={width} height={height}>
              <RightArmWaving />
            </FigureLayer>
          </Animate>
        ) : null}

        <FigureLayer width={width} height={height}>
          <PlacedHead expression={spec.expression} headwear={spec.headwear} />
        </FigureLayer>

        {spec.ball ? (
          <BallLayer width={width} height={height} scale={scale} {...spec.ball} />
        ) : null}
      </Animate>
    </View>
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

/**
 * The ball sits clear of the head and arm, so drawing it on top of the head
 * layer (the sheet draws it just before) changes nothing visible.
 */
function BallLayer({ width, height, scale, cx, cy, motion }: {
  width: number;
  height: number;
  scale: number;
  cx: number;
  cy: number;
  motion: 'still' | 'bounce';
}) {
  const ball = (
    <FigureLayer width={width} height={height}>
      <PaddleBall cx={cx} cy={cy} />
    </FigureLayer>
  );
  if (motion === 'still') return ball;
  return (
    <Animate
      loop
      duration={BALL_MS}
      style={StyleSheet.absoluteFill}
      keyframes={{
        '0%': { transform: [{ translateY: 0 }] },
        '50%': { transform: [{ translateY: -BALL_LIFT * scale }] },
        '100%': { transform: [{ translateY: 0 }] },
      }}
    >
      {ball}
    </Animate>
  );
}

const HEAD_LABELS: Record<KindlExpression, string> = {
  smile: 'Kindl',
  grin: 'Kindl',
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
