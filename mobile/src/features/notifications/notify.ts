/**
 * Notifications for community members.
 *
 * Right now these are local notifications on this phone (they work in Expo Go).
 * TODO(backend): when someone checks in, the server should send a push to every
 * member of that court instead (expo-notifications push tokens + Expo push
 * service). Remote push doesn't work in Expo Go on Android; it needs a dev build.
 */
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';

const supported = process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android';

if (supported) {
  // Show the banner even while the app is open: that's when "come play" matters most.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

/** Asks once; returns whether we may notify. Called when you join a court. */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (!supported) return false;
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch (e) {
    console.warn('Notification permission failed:', e);
    return false;
  }
}

export async function notifyCheckIn(args: { courtId: string; courtName: string; emoji: string; who: string }) {
  if (!supported) return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `${args.emoji} ${args.who} is at ${args.courtName}`,
        body: 'Just checked in. Head over and play.',
        data: { courtId: args.courtId },
      },
      trigger: null,
    });
  } catch (e) {
    console.warn('Notification failed:', e);
  }
}

/** Tapping a notification opens that court. */
export function onNotificationTap(open: (courtId: string) => void): () => void {
  if (!supported) return () => {};
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    const courtId = r.notification.request.content.data?.courtId;
    if (typeof courtId === 'string') open(courtId);
  });
  return () => sub.remove();
}

/**
 * This phone's Expo push token, or null if push isn't possible here:
 * web, no permission, no EAS project id (run `npx eas-cli init` once), or
 * Expo Go on Android, which can't receive remote push (use a dev build).
 */
export async function getPushToken(): Promise<string | null> {
  if (!supported) return null;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return null;
  try {
    const { granted } = await Notifications.getPermissionsAsync();
    if (!granted) return null;
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch (e) {
    console.warn('No push token:', e);
    return null;
  }
}
