/**
 * Weekly open hour: one fixed evening per spot when everyone shows up (see the
 * project brief). Pure functions; the open hours themselves live in store.ts.
 */
import { dateFormat, t } from '@/features/i18n';
import { addDays, HOUR, MINUTE, startOfDay } from '@/features/time/week';

/** `weekday` uses JavaScript's numbering: 0 = Sunday … 6 = Saturday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type OpenHour = { weekday: Weekday; hour: number };

export const OPEN_HOUR_MINUTES = 60;
/** Reminders go out this long before an open hour starts. */
export const REMINDER_LEAD_MINUTES = 30;

/** "Thursday" / "Donnerstag" */
export function weekdayLabel(weekday: Weekday): string {
  // 2023-01-01 was a Sunday, so day 1 + weekday gives that weekday's name.
  return dateFormat({ weekday: 'long' }).format(new Date(2023, 0, 1 + weekday));
}

/** "Thursday 18:00" */
export function openHourLabel(oh: OpenHour): string {
  return `${weekdayLabel(oh.weekday)} ${oh.hour}:00`;
}

/** Start of the next open hour that hasn't ended yet (may be the one running now). */
export function nextOpenHourStart(oh: OpenHour, now: number): number {
  const today = new Date(now).getDay();
  const daysAhead = (oh.weekday - today + 7) % 7;
  const start = addDays(startOfDay(now), daysAhead) + oh.hour * HOUR;
  const end = start + OPEN_HOUR_MINUTES * MINUTE;
  return end > now ? start : addDays(start, 7);
}

/**
 * When the reminder for the next open hour goes out: REMINDER_LEAD_MINUTES
 * before it starts. Once that moment has passed (the reminder went out, or
 * the open hour is about to start or running), it is next week's.
 */
export function nextReminderAt(oh: OpenHour, now: number): number {
  const lead = REMINDER_LEAD_MINUTES * MINUTE;
  const start = nextOpenHourStart(oh, now);
  return start - lead > now ? start - lead : addDays(start, 7) - lead;
}

export type ReminderResult = 'scheduled' | 'no-open-hour' | 'not-allowed';

/** What to tell you about an open hour reminder, wherever you asked for one. */
export function reminderMessage(result: ReminderResult, openHour: OpenHour | undefined): string {
  if (result === 'no-open-hour') return t('openHour.noneHere');
  // notify.ts only schedules on iOS and Android, so on the web this always comes back 'not-allowed'.
  if (result === 'not-allowed' && process.env.EXPO_OS === 'web') return t('openHour.phoneOnly');
  if (result === 'not-allowed') return t('openHour.blocked');
  if (openHour) return t('openHour.willRemindAt', { minutes: REMINDER_LEAD_MINUTES, when: openHourLabel(openHour) });
  return t('openHour.willRemind', { minutes: REMINDER_LEAD_MINUTES });
}

/**
 * First moment a stay from `from` to `to` overlaps an open hour, or undefined.
 * Used for the "Join an open hour" quest: arriving at 17:50 for 18:00 counts.
 */
export function openHourOverlap(oh: OpenHour, from: number, to: number): number | undefined {
  for (let day = startOfDay(from); day < to; day = addDays(day, 1)) {
    if (new Date(day).getDay() !== oh.weekday) continue;
    const start = day + oh.hour * HOUR;
    const end = start + OPEN_HOUR_MINUTES * MINUTE;
    if (from < end && to > start) return Math.max(from, start);
  }
  return undefined;
}

export function isDuringOpenHour(oh: OpenHour, ms: number): boolean {
  const d = new Date(ms);
  const minutesIntoDay = d.getHours() * 60 + d.getMinutes();
  const startMinute = oh.hour * 60;
  return d.getDay() === oh.weekday && minutesIntoDay >= startMinute && minutesIntoDay < startMinute + OPEN_HOUR_MINUTES;
}
