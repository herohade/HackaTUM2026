/**
 * The design's CSS animations, as Reanimated 4 CSS animations. Every one is
 * skipped when the OS asks for reduced motion (the design's
 * `prefers-reduced-motion: reduce` rules): loops stand still, entrances show
 * their final state.
 */
import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  cubicBezier,
  useReducedMotion,
  type CSSAnimationKeyframes,
  type CSSAnimationTimingFunction,
} from 'react-native-reanimated';

type Base = { children?: ReactNode; style?: StyleProp<ViewStyle>; delay?: number; duration?: number };

type AnimateProps = Base & {
  keyframes: CSSAnimationKeyframes;
  duration: number;
  easing?: CSSAnimationTimingFunction;
  /** Loops forever; otherwise plays once and keeps its last frame. */
  loop: boolean;
};

/** Plays `keyframes` on a view, unless reduced motion is on. */
export function Animate({ keyframes, duration, delay = 0, easing = 'ease-in-out', loop, style, children }: AnimateProps) {
  const reduced = useReducedMotion();
  if (reduced) return <Animated.View style={style}>{children}</Animated.View>;
  return (
    <Animated.View
      style={[
        style,
        {
          animationName: keyframes,
          animationDuration: `${duration}ms`,
          animationDelay: `${delay}ms`,
          animationTimingFunction: easing,
          animationIterationCount: loop ? 'infinite' : 1,
          animationFillMode: 'both',
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Ball-throw easing used by the bounce loops. */
export const BOUNCE_EASING = cubicBezier(0.3, 0, 0.5, 1);
/** Slight overshoot used by the podium rise. */
export const RISE_EASING = cubicBezier(0.2, 0.9, 0.3, 1.2);

// ---------- loops ----------

/** Gentle up and down (cpFloat). */
export function Float({ distance = 6, duration = 4000, ...rest }: Base & { distance?: number }) {
  return (
    <Animate
      {...rest}
      loop
      duration={duration}
      keyframes={{
        '0%': { transform: [{ translateY: 0 }] },
        '50%': { transform: [{ translateY: -distance }] },
        '100%': { transform: [{ translateY: 0 }] },
      }}
    />
  );
}

/** Float with a slow tilt (cpFloatSlow, the welcome paddle). */
export function FloatTilt({ distance = 10, from = -8, to = -2, duration = 6000, ...rest }: Base & { distance?: number; from?: number; to?: number }) {
  return (
    <Animate
      {...rest}
      loop
      duration={duration}
      keyframes={{
        '0%': { transform: [{ translateY: 0 }, { rotate: `${from}deg` }] },
        '50%': { transform: [{ translateY: -distance }, { rotate: `${to}deg` }] },
        '100%': { transform: [{ translateY: 0 }, { rotate: `${from}deg` }] },
      }}
    />
  );
}

/** Full turns (cpSpin): decorative stars (14 s), loading spinners (1 s). */
export function Spin({ duration = 14000, ...rest }: Base) {
  return (
    <Animate
      {...rest}
      loop
      duration={duration}
      easing="linear"
      keyframes={{ from: { transform: [{ rotate: '0deg' }] }, to: { transform: [{ rotate: '360deg' }] } }}
    />
  );
}

/** Rocks between -degrees and +degrees (cpWobble, cpTilt, cpCrown). */
export function Wobble({ degrees = 6, duration = 1200, lift = 0, ...rest }: Base & { degrees?: number; lift?: number }) {
  return (
    <Animate
      {...rest}
      loop
      duration={duration}
      keyframes={{
        '0%': { transform: [{ translateY: 0 }, { rotate: `${-degrees}deg` }] },
        '50%': { transform: [{ translateY: -lift }, { rotate: `${degrees}deg` }] },
        '100%': { transform: [{ translateY: 0 }, { rotate: `${-degrees}deg` }] },
      }}
    />
  );
}

/** A ball bouncing (cpBounce). Pair with `BounceShadow` underneath. */
export function Bounce({ height = 46, duration = 1600, ...rest }: Base & { height?: number }) {
  return (
    <Animate
      {...rest}
      loop
      duration={duration}
      easing={BOUNCE_EASING}
      keyframes={{
        '0%': { transform: [{ translateY: 0 }] },
        '45%': { transform: [{ translateY: -height }] },
        '100%': { transform: [{ translateY: 0 }] },
      }}
    />
  );
}

/** The ball's shadow shrinking while it's in the air (cpShadow). */
export function BounceShadow({ duration = 1500, ...rest }: Base) {
  return (
    <Animate
      {...rest}
      loop
      duration={duration}
      easing={BOUNCE_EASING}
      keyframes={{
        '0%': { transform: [{ scale: 1 }], opacity: 0.9 },
        '45%': { transform: [{ scale: 0.5 }], opacity: 0.4 },
        '100%': { transform: [{ scale: 1 }], opacity: 0.9 },
      }}
    />
  );
}

/** Fades between dim and full (cpDots); stagger with `delay`. */
export function Blink({ duration = 1200, ...rest }: Base) {
  return (
    <Animate {...rest} loop duration={duration} keyframes={{ '0%': { opacity: 0.25 }, '50%': { opacity: 1 }, '100%': { opacity: 0.25 } }} />
  );
}

/** A ring growing and fading behind something (cpRipple, cpYou). */
export function Ripple({ from = 0.9, to = 1.5, startOpacity = 0.8, duration = 1800, ...rest }: Base & { from?: number; to?: number; startOpacity?: number }) {
  return (
    <Animate
      {...rest}
      loop
      duration={duration}
      easing="ease-out"
      keyframes={{
        '0%': { transform: [{ scale: from }], opacity: startOpacity },
        '100%': { transform: [{ scale: to }], opacity: 0 },
      }}
    />
  );
}

/** Side to side (cpDrift, the offline cloud). */
export function Drift({ distance = 8, duration = 5000, ...rest }: Base & { distance?: number }) {
  return (
    <Animate
      {...rest}
      loop
      duration={duration}
      keyframes={{
        '0%': { transform: [{ translateX: -distance }] },
        '50%': { transform: [{ translateX: distance }] },
        '100%': { transform: [{ translateX: -distance }] },
      }}
    />
  );
}

// ---------- entrances ----------

/** Scales up with a small overshoot (cpPop). */
export function PopIn({ from = 0.6, overshoot = 1.08, duration = 500, ...rest }: Base & { from?: number; overshoot?: number }) {
  return (
    <Animate
      {...rest}
      loop={false}
      duration={duration}
      easing="ease-out"
      keyframes={{
        '0%': { transform: [{ scale: from }], opacity: 0 },
        '70%': { transform: [{ scale: overshoot }], opacity: 1 },
        '100%': { transform: [{ scale: 1 }], opacity: 1 },
      }}
    />
  );
}

/** Slides up into place (cpSheet 40 px, cpIn 14 px for list items). */
export function SlideIn({ distance = 40, duration = 500, ...rest }: Base & { distance?: number }) {
  return (
    <Animate
      {...rest}
      loop={false}
      duration={duration}
      easing="ease-out"
      keyframes={{
        from: { transform: [{ translateY: distance }], opacity: 0 },
        to: { transform: [{ translateY: 0 }], opacity: 1 },
      }}
    />
  );
}

/** Drops in with a twist (cpCoin). */
export function CoinDrop({ duration = 700, ...rest }: Base) {
  return (
    <Animate
      {...rest}
      loop={false}
      duration={duration}
      easing="ease-out"
      keyframes={{
        '0%': { transform: [{ translateY: -30 }, { rotate: '-20deg' }], opacity: 0 },
        '60%': { transform: [{ translateY: 4 }, { rotate: '6deg' }], opacity: 1 },
        '100%': { transform: [{ translateY: 0 }, { rotate: '0deg' }], opacity: 1 },
      }}
    />
  );
}

/** Grows up from its bottom edge (cpRise, the podium). */
export function RiseIn({ duration = 700, style, ...rest }: Base) {
  return (
    <Animate
      {...rest}
      style={[{ transformOrigin: 'bottom' }, style]}
      loop={false}
      duration={duration}
      easing={RISE_EASING}
      keyframes={{ from: { transform: [{ scaleY: 0.1 }] }, to: { transform: [{ scaleY: 1 }] } }}
    />
  );
}
