/**
 * Decorations of the sign-in screens, all hidden from screen readers:
 * Log in's floating paddle and ball, Reset password's swinging key and the
 * envelope that flies in once the link is "sent". Coordinates are the design's.
 */
import { View } from 'react-native';

import { Ball } from '@/components/art';
import { Icon } from '@/components/icon';
import { Animate, Float } from '@/components/motion';
import { art, chunky, colors, insetShade, radius } from '@/theme/tokens';

/** Log in's header: a big circle in the corner, a floating paddle and a ball. `top` is the safe-area inset. */
export function LoginHeaderArt({ top }: { top: number }) {
  return (
    <View aria-hidden pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
      <View
        style={{ position: 'absolute', right: -50, top: top - 60, width: 220, height: 220, borderRadius: 110, backgroundColor: colors.nightRaised }}
      />
      <Float distance={8} duration={4000} style={{ position: 'absolute', right: 44, top: top + 62, width: 74, height: 110 }}>
        <View
          style={{
            position: 'absolute',
            left: 18,
            top: 72,
            width: 18,
            height: 38,
            borderTopLeftRadius: 6,
            borderTopRightRadius: 6,
            borderBottomLeftRadius: 9,
            borderBottomRightRadius: 9,
            backgroundColor: art.paddleHandle,
            transform: [{ rotate: '14deg' }],
          }}
        />
        <View
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: 74,
            height: 78,
            borderRadius: 37,
            backgroundColor: colors.coral,
            boxShadow: insetShade(-8, -9, colors.coralDeep),
            transform: [{ rotate: '14deg' }],
          }}
        />
      </Float>
      <View style={{ position: 'absolute', right: 136, top: top + 52 }}>
        <Ball size={26} />
      </View>
    </View>
  );
}

const KEY_WIDTH = 64;
const KEY_RING = 14;

/** "Forgot your password?": an orange key swinging from a hook bar. */
export function SwingingKeyArt() {
  return (
    <View aria-hidden style={{ height: 150, alignItems: 'center' }}>
      <View style={{ width: 100, height: 150 }}>
        <View style={{ position: 'absolute', left: 0, top: 0, width: 100, height: 10, borderRadius: 5, backgroundColor: colors.outline }} />
        <Animate
          loop
          duration={2600}
          style={{ position: 'absolute', left: 18, top: 8, width: KEY_WIDTH, height: 130, transformOrigin: [KEY_WIDTH / 2, 0, 0] }}
          keyframes={{
            '0%': { transform: [{ rotate: '-10deg' }] },
            '50%': { transform: [{ rotate: '10deg' }] },
            '100%': { transform: [{ rotate: '-10deg' }] },
          }}
        >
          <View style={{ position: 'absolute', left: 29, top: 0, width: 6, height: 36, backgroundColor: colors.outline }} />
          <View
            style={{
              position: 'absolute',
              left: 0,
              top: 30,
              width: KEY_WIDTH,
              height: KEY_WIDTH,
              borderRadius: KEY_WIDTH / 2,
              borderWidth: KEY_RING,
              borderColor: colors.orange,
            }}
          />
          <View style={{ position: 'absolute', left: 25, top: 88, width: 14, height: 42, borderRadius: 4, backgroundColor: colors.orange }} />
          <View style={{ position: 'absolute', left: 39, top: 104, width: 14, height: 8, backgroundColor: colors.orange }} />
          <View style={{ position: 'absolute', left: 39, top: 118, width: 10, height: 8, backgroundColor: colors.orange }} />
        </Animate>
      </View>
    </View>
  );
}

const CHECK_BADGE = 34;

/** "Check your inbox": an envelope with a teal tick flies in. */
export function SentEnvelopeArt() {
  return (
    <View aria-hidden style={{ height: 150, alignItems: 'center' }}>
      <Animate
        loop={false}
        duration={700}
        easing="ease-out"
        style={{ marginTop: 30, width: 120, height: 84 }}
        keyframes={{
          '0%': { opacity: 0, transform: [{ translateX: -40 }, { translateY: 30 }, { rotate: '-12deg' }] },
          '60%': { opacity: 1, transform: [{ translateX: 6 }, { translateY: -6 }, { rotate: '4deg' }] },
          '100%': { opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }, { rotate: '0deg' }] },
        }}
      >
        <View
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: 120,
            height: 84,
            borderRadius: radius.sm,
            backgroundColor: colors.card,
            boxShadow: chunky(6, colors.floatShadow),
          }}
        />
        <View
          style={{
            position: 'absolute',
            left: 22,
            top: -22,
            width: 76,
            height: 76,
            borderRadius: 10,
            backgroundColor: colors.primarySoft,
            transform: [{ rotate: '45deg' }, { scaleY: 0.6 }],
          }}
        />
        <View
          style={{
            position: 'absolute',
            left: 80,
            top: -14,
            width: CHECK_BADGE,
            height: CHECK_BADGE,
            borderRadius: CHECK_BADGE / 2,
            backgroundColor: colors.teal,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="check" size={18} color={colors.inverse} strokeWidth={4} />
        </View>
      </Animate>
    </View>
  );
}
