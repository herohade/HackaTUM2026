/**
 * "Nobody here yet" pieces: the empty ping-pong table with a ball bouncing on
 * it (cpBounce / cpShadow), and the three "looking" dots (cpDots). Decorative.
 */
import { useState } from 'react';
import { View } from 'react-native';

import { Ball, PingPongTable } from '@/components/art';
import { Blink, Bounce, BounceShadow } from '@/components/motion';
import { colors, radius, space } from '@/theme/tokens';

const ART_HEIGHT = 200;
const TABLE_WIDTH = 302;
const TABLE_THICKNESS = 50;
/** The design's table is 20 in from each side of the content. */
const TABLE_MARGIN = 20;
/** Top of the net post in the design; the table top sits 18 below it. */
const TABLE_TOP = 104;
const BALL = 34;
/** The ball lands this far in from the table's left edge. */
const BALL_INSET = 50;
/** Where the ball rests: its bottom just on the table top. */
const BALL_TOP = 92;
const BOUNCE_MS = 1500;

export function EmptyTable() {
  // Measured, not the window size: on web the first (server-rendered) pass reports a 0-wide window.
  const [available, setAvailable] = useState(0);
  // Shrinks on narrow phones; never wider than the design.
  const width = Math.min(TABLE_WIDTH, available - 2 * TABLE_MARGIN);
  const ballLeft = (BALL_INSET * width) / TABLE_WIDTH;
  return (
    <View
      aria-hidden
      onLayout={(e) => setAvailable(e.nativeEvent.layout.width)}
      style={{ height: ART_HEIGHT, alignItems: 'center' }}
    >
      {width > 0 ? (
        <View style={{ width, height: ART_HEIGHT }}>
          <View style={{ position: 'absolute', top: TABLE_TOP }}>
            <PingPongTable width={width} height={TABLE_THICKNESS} />
          </View>
          <BounceShadow
            duration={BOUNCE_MS}
            style={{
              position: 'absolute',
              left: ballLeft,
              top: BALL_TOP + BALL,
              width: BALL,
              height: space.snug,
              borderRadius: radius.pill,
              backgroundColor: colors.mintShadow,
            }}
          />
          <Bounce height={58} duration={BOUNCE_MS} style={{ position: 'absolute', left: ballLeft, top: BALL_TOP }}>
            <Ball size={BALL} />
          </Bounce>
        </View>
      ) : null}
    </View>
  );
}

const DOT = 10;

/** Three dots fading in turn: still looking. */
export function LookingDots() {
  return (
    <View aria-hidden style={{ flexDirection: 'row', gap: space.tight }}>
      {[0, 200, 400].map((delay) => (
        <Blink key={delay} delay={delay} style={{ width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: colors.mint }} />
      ))}
    </View>
  );
}
