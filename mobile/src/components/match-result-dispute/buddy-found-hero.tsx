/**
 * The top of "12 Buddy found" (Match.dc.html:55-92): a white speech bubble
 * that pops in, Kindl jumping for joy with twinkling stars around it, and a
 * ground shadow that shrinks while Kindl is in the air. Every loop stands
 * still under reduced motion (`Animate` in components/motion.tsx).
 */
import { Text, View } from 'react-native';
import Svg, { Ellipse } from 'react-native-svg';

import { Icon } from '@/components/icon';
import { Mascot, mascotJumpKeyframes } from '@/components/mascot/mascot';
import { Animate, Blink, PopIn } from '@/components/motion';
import { t } from '@/features/i18n';
import { chunky, colors, radius, space, type } from '@/theme/tokens';

/** The design draws Kindl 200 wide (233 tall) on this screen. */
const KINDL_SIZE = 200;
const KINDL_HEIGHT = (KINDL_SIZE * 7) / 6;
/** Kindl's jump (cp-jump) and its shadow (cp-shadow) share one beat, so they stay in step. */
const JUMP_MS = 950;
const JUMP_LIFT = 34;
/** Stars twinkle in two groups, half a beat apart (cp-tw1, cp-tw2). */
const TWINKLE_MS = 900;
const TWINKLE_OFFSET_MS = 450;

const BUBBLE_TAIL = 18;
const SHADOW = { width: 120, height: 12 } as const;

/**
 * The design's stars, moved from its 300-unit figure space to the 200 px
 * figure. Decorative colours only: the mint star is `mint`, never `live`.
 */
const STARS = [
  { left: 1, top: 20, size: 26, color: colors.orange, delay: 0 },
  { left: 175, top: 15, size: 22, color: colors.mint, delay: TWINKLE_OFFSET_MS },
  { left: -9, top: 127, size: 18, color: colors.pink, delay: TWINKLE_OFFSET_MS },
  { left: 183, top: 131, size: 21, color: colors.inverse, delay: 0 },
] as const;

export function BuddyFoundHero() {
  return (
    <View style={{ alignItems: 'center', gap: space.cozy }}>
      <SpeechBubble text={t('buddy.found')} />
      <JumpingKindl />
    </View>
  );
}

/** Kept above Kindl, so the jump passes behind the words instead of covering them. */
function SpeechBubble({ text }: { text: string }) {
  return (
    <PopIn overshoot={1.06} style={{ zIndex: 1 }}>
      <View
        style={{
          backgroundColor: colors.card,
          borderRadius: radius.xxl,
          paddingVertical: space.snug,
          paddingHorizontal: space.gutter,
          boxShadow: chunky(5, colors.whiteShadow),
        }}
      >
        <Text accessibilityRole="header" style={[type.headingLarge, { color: colors.text, textAlign: 'center' }]}>
          {text}
        </Text>
        <View
          aria-hidden
          style={{
            position: 'absolute',
            left: '50%',
            bottom: -BUBBLE_TAIL / 2,
            width: BUBBLE_TAIL,
            height: BUBBLE_TAIL,
            marginLeft: -BUBBLE_TAIL / 2,
            backgroundColor: colors.card,
            transform: [{ rotate: '45deg' }],
          }}
        />
      </View>
    </PopIn>
  );
}

/** The stars jump with Kindl: the design draws them inside the same jumping SVG (Match.dc.html:61, 86-89). */
function JumpingKindl() {
  return (
    <View style={{ alignItems: 'center' }}>
      <Animate
        loop
        duration={JUMP_MS}
        style={{ width: KINDL_SIZE, height: KINDL_HEIGHT, transformOrigin: [KINDL_SIZE / 2, KINDL_HEIGHT, 0] }}
        keyframes={mascotJumpKeyframes(JUMP_LIFT)}
      >
        <Mascot pose="joy" size={KINDL_SIZE} />
        <Stars />
      </Animate>
      <JumpShadow />
    </View>
  );
}

function Stars() {
  return STARS.map((star) => (
    <Blink
      key={`${star.left},${star.top}`}
      duration={TWINKLE_MS}
      delay={star.delay}
      style={{ position: 'absolute', left: star.left, top: star.top }}
    >
      <Icon name="star" size={star.size} color={star.color} />
    </Blink>
  ));
}

/** The design's cp-shadow: narrower and fainter at the top of the jump. */
function JumpShadow() {
  return (
    <Animate
      loop
      duration={JUMP_MS}
      style={{ marginTop: -space.xs }}
      keyframes={{
        '0%': { transform: [{ scaleX: 1 }], opacity: 1 },
        '45%': { transform: [{ scaleX: 0.6 }], opacity: 0.5 },
        '100%': { transform: [{ scaleX: 1 }], opacity: 1 },
      }}
    >
      <Svg aria-hidden width={SHADOW.width} height={SHADOW.height}>
        <Ellipse cx={SHADOW.width / 2} cy={SHADOW.height / 2} rx={SHADOW.width / 2} ry={SHADOW.height / 2} fill={colors.nightSunken} />
      </Svg>
    </Animate>
  );
}
