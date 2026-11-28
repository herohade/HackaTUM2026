/**
 * "Open hour reminders" for your home spot. While the setting is on, you are
 * signed in and your home spot has an open hour, its next reminder is
 * scheduled. It moves with the home spot (the old spot's is cancelled), and
 * next week's is scheduled once this week's has gone out. This is the only
 * place that schedules the home spot's reminder.
 */
import { useEffect, useRef } from 'react';

import { nextReminderAt, type ReminderResult } from '@/features/community/open-hours';
import { cancelOpenHourReminder, remindOpenHour, useNow, useOpenHour } from '@/features/community/store';
import { isSignedIn } from '@/features/profile/profile';
import { useProfile, useSettings } from '@/features/profile/store';
import { useHomeSpotId } from '@/features/profile/use-home-spot';
import { createStore, useStore } from '@/features/store/create-store';

/** The last outcome, so Profile can say when notifications are blocked. Null while no reminder is wanted. */
const outcome = createStore<{ result: ReminderResult | null }>({ result: null });

/** Mount once, in the root layout. */
export function useHomeSpotReminder() {
  const profile = useProfile();
  const { reminders } = useSettings();
  const homeId = useHomeSpotId();
  const openHour = useOpenHour(homeId);
  const now = useNow(60000);
  const target = isSignedIn(profile) && reminders && openHour ? homeId : undefined;
  // Changes once a week (after the reminder went out), which schedules the next one.
  const at = target && openHour ? nextReminderAt(openHour, now) : undefined;
  const scheduledFor = useRef<string | undefined>(undefined);

  useEffect(() => {
    const previous = scheduledFor.current;
    scheduledFor.current = target;
    if (previous && previous !== target) {
      cancelOpenHourReminder(previous).catch((e: unknown) => console.warn('Cancelling the old home spot reminder failed:', e));
    }
    if (!target || at === undefined) {
      outcome.set({ result: null });
      return;
    }
    remindOpenHour(target)
      .then((result) => outcome.set({ result }))
      .catch((e: unknown) => console.warn('Home spot reminder failed:', e));
  }, [target, at]);
}

export function useHomeReminderResult(): ReminderResult | null {
  return useStore(outcome).result;
}
