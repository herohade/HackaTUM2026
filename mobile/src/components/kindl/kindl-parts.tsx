/**
 * The shapes Kindl is drawn from, copied from the mascot sheet (MascotKindl,
 * OnboardingKindl, MatchKindl). Two coordinate spaces, as in the design:
 * the head is drawn in 200 x 200, the full figure in 300 x 350 with the head
 * placed at translate(50, 0). Pure flat vector: no gradients, no strokes on fills.
 * `kindl.tsx` composes these into poses; nothing else should need them.
 */
import { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { art, colors } from '@/theme/tokens';

/** The full figure's viewBox and where its head sits in it. */
export const BODY_BOX = { width: 300, height: 350 } as const;
export const HEAD_BOX = 200;
const HEAD_OFFSET_X = 50;

/**
 * Mascot-only colours. The sheet's hood is #251C4D; inside the app Kindl wears
 * the darker #1B1340 so it reads on `night` (SCREENS.md, "Kindl's colour").
 */
export const kindlColors = {
  navy: '#1B1340',
  gold: '#FFC233',
  /** The hood's inner ring, a deeper gold than the trim. */
  ring: '#F5A800',
  skin: '#FFD9B8',
  hair: '#FFE14D',
  cheek: '#FF9C8A',
  mouth: '#7A3210',
  red: '#E5484D',
  eyeWhite: colors.inverse,
  pupil: colors.text,
  paddle: colors.coral,
  paddleHandle: art.paddleHandle,
  basketball: art.basketball,
  basketballLines: art.basketballLines,
  tongue: '#FF7A8A',
  sweat: '#7CC4F5',
  band: colors.teal,
  bib: colors.inverse,
  ball: colors.inverse,
  pin: colors.mint,
} as const;

const C = kindlColors;

// ---------- head (200 x 200) ----------

/** Face expressions. `grin` is the onboarding wave's open smile; the rest are the sheet's. */
export type KindlExpression = 'smile' | 'grin' | 'wink' | 'cheer' | 'sleepy' | 'oops';
export type KindlHeadwear = 'none' | 'sweatband';

function HeadBase({ headwear }: { headwear: KindlHeadwear }) {
  return (
    <>
      <Path d="M118 16 Q152 -6 170 22 Q148 20 138 36 Z" fill={C.navy} />
      <Path d="M100 8 C150 12 182 58 178 118 C176 160 150 190 100 192 C50 190 24 160 22 118 C18 58 50 12 100 8 Z" fill={C.navy} />
      <Circle cx={100} cy={112} r={63} fill={C.ring} />
      <Circle cx={100} cy={114} r={54} fill={C.skin} />
      <Path d="M48 104 Q62 56 100 60 Q140 56 152 104 Q138 82 118 86 Q108 74 96 86 Q72 80 48 104 Z" fill={C.hair} />
      {headwear === 'sweatband' ? (
        <Path d="M30 78 Q100 26 170 78" fill="none" stroke={C.band} strokeWidth={14} strokeLinecap="round" />
      ) : null}
      <Circle cx={62} cy={136} r={9} fill={C.cheek} />
      <Circle cx={138} cy={136} r={9} fill={C.cheek} />
    </>
  );
}

function OpenEyes() {
  return (
    <>
      <Ellipse cx={80} cy={114} rx={13} ry={16} fill={C.eyeWhite} />
      <Ellipse cx={120} cy={114} rx={13} ry={16} fill={C.eyeWhite} />
      <Circle cx={82} cy={116} r={8} fill={C.pupil} />
      <Circle cx={118} cy={116} r={8} fill={C.pupil} />
      <Circle cx={85} cy={112} r={3} fill={C.eyeWhite} />
      <Circle cx={121} cy={112} r={3} fill={C.eyeWhite} />
    </>
  );
}

function Face({ expression }: { expression: KindlExpression }) {
  switch (expression) {
    case 'smile':
      return (
        <>
          <OpenEyes />
          <Path d="M88 142 q12 12 24 0" fill="none" stroke={C.mouth} strokeWidth={3.5} strokeLinecap="round" />
        </>
      );
    case 'grin':
      return (
        <>
          <OpenEyes />
          <Path d="M86 140 Q100 158 114 140 Z" fill={C.mouth} />
        </>
      );
    case 'wink':
      return (
        <>
          <Ellipse cx={80} cy={114} rx={13} ry={16} fill={C.eyeWhite} />
          <Circle cx={82} cy={116} r={8} fill={C.pupil} />
          <Circle cx={85} cy={112} r={3} fill={C.eyeWhite} />
          <Path d="M106 116 Q120 104 134 116" fill="none" stroke={C.pupil} strokeWidth={6} strokeLinecap="round" />
          <Path d="M84 140 Q100 156 116 140" fill={C.eyeWhite} stroke={C.mouth} strokeWidth={3.5} strokeLinejoin="round" />
        </>
      );
    case 'cheer':
      return (
        <>
          <Path d="M66 118 Q80 100 94 118 M106 118 Q120 100 134 118" fill="none" stroke={C.pupil} strokeWidth={6} strokeLinecap="round" />
          <Path d="M84 138 Q100 164 116 138 Z" fill={C.mouth} />
          <Ellipse cx={100} cy={150} rx={7} ry={4.5} fill={C.tongue} />
        </>
      );
    case 'sleepy':
      return (
        <>
          <OpenEyes />
          <Rect x={64} y={96} width={32} height={18} fill={C.skin} />
          <Rect x={104} y={96} width={32} height={18} fill={C.skin} />
          <Path d="M66 114 h28 M106 114 h28" stroke={C.mouth} strokeWidth={4} strokeLinecap="round" />
          <Path d="M91 146 h18" stroke={C.mouth} strokeWidth={4} strokeLinecap="round" />
        </>
      );
    case 'oops':
      return (
        <>
          <Ellipse cx={80} cy={114} rx={14} ry={17} fill={C.eyeWhite} />
          <Ellipse cx={120} cy={114} rx={14} ry={17} fill={C.eyeWhite} />
          <Circle cx={80} cy={116} r={5} fill={C.pupil} />
          <Circle cx={120} cy={116} r={5} fill={C.pupil} />
          <Ellipse cx={100} cy={148} rx={6} ry={8} fill={C.mouth} />
          <Path d="M150 84 q9 15 0 20 q-9 -5 0 -20 z" fill={C.sweat} />
        </>
      );
  }
}

/** The head in its own 200 x 200 space. */
export function KindlHeadShapes({ expression, headwear }: { expression: KindlExpression; headwear: KindlHeadwear }) {
  return (
    <>
      <HeadBase headwear={headwear} />
      <Face expression={expression} />
    </>
  );
}

/** The head placed on the 300 x 350 figure. */
export function PlacedHead(props: { expression: KindlExpression; headwear: KindlHeadwear }) {
  return (
    <G transform={`translate(${HEAD_OFFSET_X},0)`}>
      <KindlHeadShapes {...props} />
    </G>
  );
}

// ---------- body (300 x 350) ----------

/** Ground shadow under the shoes; its colour is a darker tone of whatever Kindl stands on. */
export function GroundShadow({ color, rx, ry }: { color: string; rx: number; ry: number }) {
  return <Ellipse cx={150} cy={342} rx={rx} ry={ry} fill={color} />;
}

/** The sheet's robe trim: the athlete drops the centre stripe for a sports bib. */
export type RobeTrim = 'stripe' | 'bib';

/** Shoes, A-line robe and its gold trim. */
export function Robe({ trim }: { trim: RobeTrim }) {
  return (
    <>
      <Ellipse cx={124} cy={330} rx={24} ry={11} fill={C.red} />
      <Ellipse cx={176} cy={330} rx={24} ry={11} fill={C.red} />
      <Path d="M112 180 Q150 168 188 180 L220 310 Q150 326 80 310 Z" fill={C.navy} />
      {trim === 'stripe' ? (
        <>
          <Path d="M150 182 V316" stroke={C.gold} strokeWidth={8} />
          <Path d="M95 250 Q150 262 205 250" fill="none" stroke={C.gold} strokeWidth={8} />
        </>
      ) : null}
      <Path d="M80 310 Q150 326 220 310" fill="none" stroke={C.gold} strokeWidth={10} strokeLinecap="round" />
      {trim === 'bib' ? (
        <>
          <Rect x={118} y={194} width={64} height={62} rx={14} fill={C.bib} />
          <Rect x={118} y={218} width={64} height={12} fill={C.band} />
        </>
      ) : null}
    </>
  );
}

function Sleeve({ d }: { d: string }) {
  return <Path d={d} fill="none" stroke={C.navy} strokeWidth={28} strokeLinecap="round" />;
}

/** A cuff (gold, or white for the athlete) with the hand peeking out of it. */
function Hand({ cuffX, cuffY, handX, handY, handR, cuffColor = C.gold, cuffR = 15 }: {
  cuffX: number;
  cuffY: number;
  handX: number;
  handY: number;
  handR: number;
  cuffColor?: string;
  /** The joy pose's raised hands are drawn a little bigger in the design. */
  cuffR?: number;
}) {
  return (
    <>
      <Circle cx={cuffX} cy={cuffY} r={cuffR} fill={cuffColor} />
      <Circle cx={handX} cy={handY} r={handR} fill={C.skin} />
    </>
  );
}

/** Left arm tucked, the red book of the Münchner Kindl under it (the sheet's poses). */
export function LeftArmWithBook() {
  return (
    <>
      <Sleeve d="M114 202 Q84 220 86 250" />
      <Rect x={58} y={244} width={42} height={52} rx={7} fill={C.red} transform="rotate(-10 79 270)" />
      <Rect x={66} y={252} width={26} height={5} rx={2.5} fill={C.gold} transform="rotate(-10 79 270)" />
      <Hand cuffX={88} cuffY={254} handX={88} handY={258} handR={12} />
    </>
  );
}

/** Left arm down, the paddle hanging from it (onboarding wave). */
export function LeftArmWithPaddle() {
  return (
    <>
      <Sleeve d="M114 202 Q84 220 84 250" />
      <Path d="M82 258 L70 280" stroke={C.paddleHandle} strokeWidth={12} strokeLinecap="round" />
      <Circle cx={56} cy={304} r={30} fill={C.paddle} />
      <Hand cuffX={84} cuffY={254} handX={84} handY={258} handR={12} />
    </>
  );
}

/** Left arm raised in a cheer, white athlete cuff (match). */
export function LeftArmRaised() {
  return (
    <>
      <Sleeve d="M114 202 Q78 196 66 166" />
      <Hand cuffX={65} cuffY={164} handX={63} handY={158} handR={13} cuffColor={C.bib} />
    </>
  );
}

/** Right arm up, open hand: the waving arm. Pivots around (186, 202). */
export function RightArmWaving() {
  return (
    <>
      <Sleeve d="M186 202 Q226 190 236 152" />
      <Hand cuffX={237} cuffY={150} handX={238} handY={144} handR={13} />
    </>
  );
}
/** Where the waving arm meets the robe, in figure units. */
export const WAVE_PIVOT = { x: 186, y: 202 } as const;

/** Right arm holding the paddle up. The ball above it is drawn separately so it can bounce. */
export function RightArmPaddle({ cuff }: { cuff: 'gold' | 'white' }) {
  return (
    <>
      <Sleeve d="M186 202 Q224 196 238 172" />
      <Path d="M242 164 L252 146" stroke={C.paddleHandle} strokeWidth={12} strokeLinecap="round" />
      <Circle cx={264} cy={116} r={34} fill={C.paddle} />
      <Hand cuffX={239} cuffY={172} handX={241} handY={168} handR={12} cuffColor={cuff === 'white' ? C.bib : C.gold} />
    </>
  );
}

/** The table-tennis ball above the paddle. */
export function PaddleBall({ cx, cy }: { cx: number; cy: number }) {
  return <Circle cx={cx} cy={cy} r={11} fill={C.ball} />;
}

/** Right arm holding a basketball up. */
export function RightArmBasketball() {
  return (
    <>
      <Sleeve d="M186 202 Q228 190 234 154" />
      <Circle cx={246} cy={108} r={40} fill={C.basketball} />
      <Path
        d="M246 68 v80 M206 108 h80 M218 80 q18 28 0 56 M274 80 q-18 28 0 56"
        fill="none"
        stroke={C.basketballLines}
        strokeWidth={3}
      />
      <Hand cuffX={234} cuffY={152} handX={235} handY={148} handR={12} />
    </>
  );
}

/** Left arm tucked in at the waist, open hand (onboarding: pointing at the map pin). */
export function LeftArmTucked() {
  return (
    <>
      <Sleeve d="M114 204 Q74 222 102 254" />
      <Hand cuffX={104} cuffY={257} handX={104} handY={252} handR={13} />
    </>
  );
}

/** Right arm straight out, pointing at the map pin. Pivots around (186, 204). */
export function RightArmPointing() {
  return (
    <>
      <Sleeve d="M186 204 L242 184" />
      <Hand cuffX={246} cuffY={185} handX={246} handY={180} handR={13} />
    </>
  );
}
/** Where the pointing arm meets the robe, in figure units. */
export const POINT_PIVOT = { x: 186, y: 204 } as const;

/** The map pin Kindl points at. Decorative teal (`mint`): it isn't a live court. */
export function MapPin() {
  return (
    <>
      <Path d="M270 138 L252 104 H288 Z" fill={C.pin} />
      <Circle cx={270} cy={92} r={26} fill={C.pin} />
      <Circle cx={270} cy={92} r={10} fill={C.eyeWhite} />
    </>
  );
}

/** Left arm up, holding the paddle high (onboarding: play together). */
export function LeftArmPaddleUp() {
  return (
    <>
      <Path d="M52 142 L44 118" stroke={C.paddleHandle} strokeWidth={12} strokeLinecap="round" />
      <Circle cx={36} cy={88} r={30} fill={C.paddle} />
      <Sleeve d="M114 204 Q60 198 54 148" />
      <Hand cuffX={53} cuffY={145} handX={53} handY={140} handR={13} />
    </>
  );
}

/** Right arm up, open hand: it has just tossed the basketball. */
export function RightArmTossing() {
  return (
    <>
      <Sleeve d="M186 204 Q240 198 246 148" />
      <Hand cuffX={247} cuffY={145} handX={247} handY={140} handR={13} />
    </>
  );
}

/** The tossed basketball, drawn on its own layer so it can fly and spin. */
export const TOSSED_BALL = { cx: 250, cy: 86 } as const;
export function TossedBasketball() {
  return (
    <>
      <Circle cx={TOSSED_BALL.cx} cy={TOSSED_BALL.cy} r={34} fill={C.basketball} />
      <Path
        d="M250 52 v68 M216 86 h68 M227 63 q15 23 0 47 M273 63 q-15 23 0 47"
        fill="none"
        stroke={C.basketballLines}
        strokeWidth={3}
      />
    </>
  );
}

/** Left arm hanging at the side (the rally's players). */
export function LeftArmDown() {
  return (
    <>
      <Sleeve d="M114 204 Q92 220 96 246" />
      <Hand cuffX={97} cuffY={252} handX={97} handY={247} handR={13} />
    </>
  );
}

/** Right arm swinging the paddle forward (the rally). Pivots around HIT_PIVOT. */
export function RightArmHitting() {
  return (
    <>
      <Path d="M250 182 L262 164" stroke={C.paddleHandle} strokeWidth={12} strokeLinecap="round" />
      <Circle cx={272} cy={140} r={30} fill={C.paddle} />
      <Sleeve d="M186 204 Q226 206 246 190" />
      <Hand cuffX={248} cuffY={189} handX={248} handY={184} handR={13} />
    </>
  );
}
/** The bottom-left corner of the hitting arm, where the design rotates it from. */
export const HIT_PIVOT = { x: 172, y: 218 } as const;

/** Left arm thrown high, open hand, gold cuff: jumping for joy (Buddy found). */
export function LeftArmJoy() {
  return (
    <>
      <Sleeve d="M114 204 Q56 188 44 132" />
      <Hand cuffX={42} cuffY={129} handX={42} handY={124} handR={14} cuffR={16} />
    </>
  );
}

/** Right arm thrown high, the mirror of `LeftArmJoy`. */
export function RightArmJoy() {
  return (
    <>
      <Sleeve d="M186 204 Q244 188 256 132" />
      <Hand cuffX={258} cuffY={129} handX={258} handY={124} handR={14} cuffR={16} />
    </>
  );
}
