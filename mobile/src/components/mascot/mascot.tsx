/**
 * The app's mascot. Screens import it from here and never from a particular
 * figure, so the figure can be swapped per build:
 *
 *   EXPO_PUBLIC_MASCOT=kindl   Kindl, after the Münchner Kindl (the default)
 *   EXPO_PUBLIC_MASCOT=ball    Ball, the orange ball from the app icon
 *
 * The value is fixed when the app is built (Expo inlines EXPO_PUBLIC_*), e.g.
 * one figure for the web demo and another for a store build. See
 * deploy/PRODUCTION.md, "Mascot".
 *
 * To add a figure: draw it in the 300 x 350 box for every `MascotPose`, give it
 * a rally for Game on, add its id here, and add its texts next to
 * `MASCOT_TEXT` below.
 */
import { Kindl, jumpKeyframes } from '@/components/kindl/kindl';
import { KindlRally } from '@/components/kindl/kindl-rally';
import type { Key } from '@/features/i18n';

import { BallMascot, BallRally } from './ball';

export type MascotId = 'kindl' | 'ball';

/** Which figure this build shows. Anything but a known id is the default. */
export const MASCOT: MascotId = process.env.EXPO_PUBLIC_MASCOT === 'ball' ? 'ball' : 'kindl';

/**
 * What the mascot is doing; every figure draws all of them.
 * - `hello`, `point`, `jump`: the intro's three steps.
 * - `wave`: Onboarding. `cheer`: coins earned. `think`: waiting for someone.
 * - `joy`: Buddy found. Stands still without a ground shadow: the screen jumps
 *   it together with its stars (`mascotJumpKeyframes`) and draws the shadow.
 * - `paddle` / `basketball`: the two hero poses.
 */
export type MascotPose = 'hello' | 'point' | 'jump' | 'wave' | 'cheer' | 'joy' | 'think' | 'paddle' | 'basketball';

export type MascotProps = {
  pose: MascotPose;
  /** Width in px; the figure is 300 x 350, so the height is `size * 7 / 6`. */
  size: number;
  /** The ground shadow: a darker tone of what the mascot stands on. Defaults to `nightSunken`. */
  groundColor?: string;
};

/** The mascot, full figure, with the pose's idle animation. */
export function Mascot(props: MascotProps) {
  return MASCOT === 'ball' ? <BallMascot {...props} /> : <Kindl {...props} />;
}

/** Two mascots playing table tennis (Game on). */
export function MascotRally({ width }: { width: number }) {
  return MASCOT === 'ball' ? <BallRally width={width} /> : <KindlRally width={width} />;
}

/** Squash, leap `lift` px and land: for screens that jump the mascot together with what they draw around it. */
export const mascotJumpKeyframes = jumpKeyframes;

/** Texts that name or describe the mascot, per figure. */
const MASCOT_TEXT: Record<MascotId, { introTitle: Key }> = {
  kindl: { introTitle: 'intro.title1' },
  ball: { introTitle: 'intro.title1.ball' },
};

/** The intro's first headline, where the mascot says hello. */
export const mascotIntroTitle: Key = MASCOT_TEXT[MASCOT].introTitle;
