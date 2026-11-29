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
import { sportUnits, t } from '@/features/i18n';
import { isSignedIn, type Profile } from '@/features/profile/profile';

/** The two sport cards under "What would you like to play today?", as in the design. */
export const HOME_SPORTS = ['table_tennis', 'basketball'] as const satisfies readonly Sport[];

export function greeting(profile: Profile): string {
  return isSignedIn(profile) ? t('home.greetingName', { name: profile.name }) : t('home.greeting');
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
  const many = t(`unit.${sport}`, { count: 2 });
  const amount = n.atLeast ? t('home.countAtLeast', { count: n.count, unit: many }) : sportUnits(sport, n.count);
  if (n.scope === 'city') return t('home.countCity', { amount });
  if (n.count === 0) return t('home.countNone', { unit: many, km: NEARBY_RADIUS_M / 1000 });
  return t('home.countNearby', { amount });
}

/** The line under the home spot's name: your check-in if you're there, else its weekly open hour. */
export function homeSpotLine(input: {
  openHour: OpenHour | undefined;
  /** End of your check-in at this spot, if you're checked in there. */
  hereUntil: number | undefined;
  now: number;
}): string {
  const { openHour, hereUntil, now } = input;
  if (hereUntil !== undefined) return t('home.hereUntil', { time: formatTime(hereUntil) });
  if (!openHour) return t('home.noOpenHour');
  if (isDuringOpenHour(openHour, now)) return t('openHour.onNow');
  return t('openHour.at', { when: openHourLabel(openHour) });
}

/** "2 of 3 · 40 coins", or "Done · 40 coins earned". */
export function questCaption(q: QuestProgress): string {
  if (q.done) return t('home.questDone', { reward: q.reward });
  return t('home.questProgress', { count: q.count, target: q.target, reward: q.reward });
}

/** Subtitle of the "Planned matches" row: your matches first, then the ones you could join. */
export function plannedMatchesLine(playing: number, open: number): string {
  const openPart = t('home.openToJoin', { count: open });
  if (playing > 0 && open > 0) return `${t('home.playingIn', { count: playing })} · ${openPart}`;
  if (playing > 0) return t('home.playingIn', { count: playing });
  if (open > 0) return openPart;
  return t('home.startOne');
}
