/**
 * What the Home screen says: the greeting, the sport cards' counts, the home
 * spot line, quest captions and the planned-matches line. Pure; rendered by
 * components/home-notifications/*.
 */
import type { QuestProgress } from '@/features/coins/quests';
import { isDuringOpenHour, openHourLabel, type OpenHour } from '@/features/community/open-hours';
import { formatTime } from '@/features/courts/format';
import { countNearby, countPitches, NEARBY_RADIUS_M, type PitchCount } from '@/features/courts/nearby';
import type { Court, Sport } from '@/features/courts/osm';
import { SPORTS } from '@/features/courts/sports';
import { isSignedIn, type Profile } from '@/features/profile/profile';

/** The two sport cards under "What would you like to play today?", as in the design. */
export const HOME_SPORTS = ['table_tennis', 'basketball'] as const satisfies readonly Sport[];

export function greeting(profile: Profile): string {
  return isSignedIn(profile) ? `Servus, ${profile.name}!` : 'Servus!';
}

type Point = { lat: number; lon: number };

export type SportCount =
  /** Pitches within NEARBY_RADIUS_M of you. */
  | ({ scope: 'nearby' } & PitchCount)
  /** Your location is unknown, so every pitch in the data (the city of Munich). */
  | ({ scope: 'city' } & PitchCount);

export function sportCount(courts: Court[], sport: Sport, location: Point | null): SportCount {
  if (location) return { scope: 'nearby', ...countNearby(courts, sport, location) };
  return { scope: 'city', ...countPitches(courts, sport) };
}

/** "12 tables nearby", "No courts within 2 km", "310+ tables in Munich" (+: some spots don't say how many). */
export function sportCountLabel(sport: Sport, n: SportCount): string {
  const [one, many] = SPORTS[sport].unit;
  const amount = n.atLeast ? `${n.count}+ ${many}` : `${n.count} ${n.count === 1 ? one : many}`;
  if (n.scope === 'city') return `${amount} in Munich`;
  if (n.count === 0) return `No ${many} within ${NEARBY_RADIUS_M / 1000} km`;
  return `${amount} nearby`;
}

/** The line under the home spot's name: your check-in if you're there, else its weekly open hour. */
export function homeSpotLine(input: {
  openHour: OpenHour | undefined;
  /** End of your check-in at this spot, if you're checked in there. */
  hereUntil: number | undefined;
  now: number;
}): string {
  const { openHour, hereUntil, now } = input;
  if (hereUntil !== undefined) return `You're here until ${formatTime(hereUntil)}`;
  if (!openHour) return 'No open hour yet';
  if (isDuringOpenHour(openHour, now)) return 'Open hour is on right now';
  return `Open hour ${openHourLabel(openHour)}`;
}

/** "2 of 3 · 40 coins", or "Done · 40 coins earned". */
export function questCaption(q: QuestProgress): string {
  if (q.done) return `Done · ${q.reward} coins earned`;
  return `${q.count} of ${q.target} · ${q.reward} coins`;
}

/** Subtitle of the "Planned matches" row: your matches first, then the ones you could join. */
export function plannedMatchesLine(playing: number, open: number): string {
  const openPart = `${open} open to join`;
  if (playing > 0 && open > 0) return `You're playing in ${playing} · ${openPart}`;
  if (playing > 0) return `You're playing in ${playing}`;
  if (open > 0) return openPart;
  return 'Start one at any spot';
}
