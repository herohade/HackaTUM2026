import * as Haptics from 'expo-haptics';

/** Light haptic tick on press. A failed haptic is harmless (no motor, setting off), so it's ignored. */
export function tap() {
  if (process.env.EXPO_OS !== 'web') Haptics.selectionAsync().catch(() => {});
}
