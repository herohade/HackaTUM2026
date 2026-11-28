import * as Haptics from 'expo-haptics';
import { Platform, Vibration } from 'react-native';

/**
 * Stronger haptics than `tap()` for moments the player must not miss
 * ("12 Buddy found", the other player's answer). A failed haptic is harmless
 * (no motor, vibration turned off), so failures are ignored. Web has no
 * haptics, so both do nothing there.
 */

/** Android's pattern: wait, buzz, pause, buzz, pause, long buzz (ms). */
const BUDDY_FOUND_PATTERN = [0, 250, 120, 250, 120, 400];
/** iOS has no vibration patterns; a heavy impact this long after the success tap reads as a double buzz. */
const IOS_FOLLOW_UP_MS = 150;

const isWeb = () => process.env.EXPO_OS === 'web';

/** A buddy was found: a long, unmistakable buzz. */
export function buzzBuddyFound(): void {
  if (isWeb()) return;
  if (Platform.OS === 'android') {
    vibrateAndroid(BUDDY_FOUND_PATTERN);
    return;
  }
  buzzNotice();
  setTimeout(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
  }, IOS_FOLLOW_UP_MS);
}

/** Something changed without a tap of yours (the other player accepted, scored or cancelled). */
export function buzzNotice(): void {
  if (isWeb()) return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

function vibrateAndroid(pattern: number[]): void {
  try {
    Vibration.vibrate(pattern);
  } catch {
    // Same as a failed haptic: nothing to show the player.
  }
}
