/**
 * Seasons: four weeks, then a reset so new teams can win (project brief: three
 * to six weeks). Pure. Season 1 starts on Monday 2 November 2026, local time.
 */
import { addDays, DAY } from '@/features/time/week';

export const SEASON_WEEKS = 4;
export const SEASON_EPOCH = new Date(2026, 10, 2).getTime();

export type Season = { number: number; startsAt: number; endsAt: number; daysLeft: number; fraction: number };

export function seasonAt(now: number): Season {
  const length = SEASON_WEEKS * 7;
  // Estimate, then correct by whole seasons: calendar days can be 23 or 25 hours around DST.
  let index = Math.max(0, Math.floor((now - SEASON_EPOCH) / (length * DAY)));
  while (index > 0 && addDays(SEASON_EPOCH, index * length) > now) index--;
  while (addDays(SEASON_EPOCH, (index + 1) * length) <= now) index++;

  const startsAt = addDays(SEASON_EPOCH, index * length);
  const endsAt = addDays(startsAt, length);
  const fraction = Math.min(1, Math.max(0, (now - startsAt) / (endsAt - startsAt)));
  return { number: index + 1, startsAt, endsAt, daysLeft: Math.max(0, Math.ceil((endsAt - now) / DAY)), fraction };
}
