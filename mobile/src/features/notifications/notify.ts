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
import { t } from '@/features/i18n';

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
        title: `${args.emoji} ${t('notify.isAt', { who: args.who, court: args.courtName })}`,
        body: t('notify.checkInBody'),
        data: { courtId: args.courtId },
      },
      trigger: null,
    });
  } catch (e) {
    console.warn('Notification failed:', e);
  }
}

/** courtId → the OS id of its scheduled reminder, so it can be replaced or cancelled. In memory, like the stores. */
const reminderIds = new Map<string, string>();

/**
 * A one-off reminder at `at` (ms), e.g. before an open hour. Tapping it opens
 * the court. One per court: a new one replaces the one already set.
 */
export async function scheduleReminder(args: { courtId: string; title: string; body: string; at: number }) {
  if (!supported) return;
  try {
    await cancelReminders([args.courtId]);
    const id = await Notifications.scheduleNotificationAsync({
      content: { title: args.title, body: args.body, data: { courtId: args.courtId } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: args.at },
    });
    reminderIds.set(args.courtId, id);
  } catch (e) {
    console.warn('Reminder failed:', e);
  }
}

/** Cancels the reminders set for these courts; courts without one are skipped. */
export async function cancelReminders(courtIds: readonly string[]) {
  if (!supported) return;
  for (const courtId of courtIds) {
    const id = reminderIds.get(courtId);
    if (!id) continue;
    reminderIds.delete(courtId);
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
    } catch (e) {
      console.warn('Cancelling a reminder failed:', e);
    }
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
