/**
 * What each notification in the feed says and where tapping it goes. Pure;
 * the Notifications screen (components/home-notifications/*) renders it.
 * Items come from features/notifications (feed.ts lists the kinds).
 */
import { questTitle, type QuestId } from '@/features/coins/quests';
import { OPEN_HOUR_MINUTES } from '@/features/community/open-hours';
import type { User } from '@/features/community/types';
import { formatTime, spotName } from '@/features/courts/format';
import type { Court, Sport } from '@/features/courts/osm';
import { districtById, type DistrictId } from '@/features/districts/districts';
import { berlinWeek } from '@/features/points/rules';
import { timeLeft, type BuddyRequest, type RequestStatus } from '@/features/games/requests';
import { confirmedScore, opponentOf, scoreFor, type Game } from '@/features/games/results';
import { currentLang, dateFormat, sportInSentence, sportLabel, t, type Key } from '@/features/i18n';
import type { Settings } from '@/features/profile/profile';
import { DAY, HOUR, MINUTE, startOfDay } from '@/features/time/week';

/** Where a notification leads. The screen maps it to a route. */
export type FeedTarget =
  | { screen: 'court'; courtId: string }
  | { screen: 'request'; requestId: string }
  | { screen: 'result'; gameId: string }
  | { screen: 'dispute'; gameId: string }
  | { screen: 'ranks' }
  /** `week` is a Berlin week number (features/points/rules.ts berlinWeek). */
  | { screen: 'recap'; week: number };

export type FeedText = { title: string; subtitle: string; target?: FeedTarget };

/** "12 Nov" / "12. Nov." */
export function shortDate(at: number): string {
  return dateFormat({ day: 'numeric', month: 'short' }).format(at);
}

/** "just now", "2 min ago", "3 h ago", "yesterday", "Monday", "12 Nov". */
export function timeAgo(at: number, now: number): string {
  const elapsed = now - at;
  if (elapsed < MINUTE) return t('ago.justNow');
  if (elapsed < HOUR) return t('ago.minutes', { count: Math.floor(elapsed / MINUTE) });
  // Rounded because a day with a DST change is 23 or 25 hours long.
  const days = Math.round((startOfDay(now) - startOfDay(at)) / DAY);
  if (days === 0) return t('ago.hours', { count: Math.floor(elapsed / HOUR) });
  if (days === 1) return t('ago.yesterday');
  if (days < 7) return dateFormat({ weekday: 'long' }).format(at);
  return shortDate(at);
}

/** The spot's name, or "a spot" in the grammatical case the sentence needs (German has several). */
function placeName(court: Court | undefined, fallback: Key = 'feed.aSpot'): string {
  return court ? spotName(court) : t(fallback);
}

/** "Westpark tables · table tennis"; an unnamed spot already says its sport ("Table tennis in Altstadt"). */
function placeAndSport(court: Court | undefined, sport: Sport): string {
  if (court?.name) return `${court.name} · ${sportInSentence(sport)}`;
  return court ? spotName(court) : sportLabel(sport);
}

/** The big purple card while a request can still be answered: "Jonas wants a game". */
export function pendingRequestText(request: BuddyRequest, court: Court | undefined, now: number): FeedText {
  const seconds = Math.ceil(timeLeft(request, now).seconds);
  return {
    title: t('feed.wantsGame', { name: request.from.name }),
    subtitle: t('feed.secondsLeft', { place: placeAndSport(court, request.sport), seconds }),
    target: { screen: 'request', requestId: request.id },
  };
}

/** A request that was answered or ran out. Accepted ones lead to the game's result. */
export function pastRequestText(
  request: BuddyRequest | undefined,
  status: RequestStatus | undefined,
  at: number,
  now: number,
): FeedText {
  const ago = timeAgo(at, now);
  if (!request) return { title: t('feed.someoneWanted'), subtitle: ago };
  const title = t('feed.wantedGame', { name: request.from.name });
  if (request.answer?.kind === 'accepted') {
    return { title, subtitle: t('feed.saidYes', { ago }), target: { screen: 'result', gameId: request.answer.gameId } };
  }
  const court: FeedTarget = { screen: 'court', courtId: request.courtId };
  if (status === 'declined') return { title, subtitle: t('feed.saidNotNow', { ago }), target: court };
  return { title, subtitle: t('feed.missed', { ago }), target: court };
}

export function checkInText(who: User, court: Court | undefined, courtId: string, at: number, now: number): FeedText {
  const ago = timeAgo(at, now);
  return {
    title: t('feed.checkedIn', { name: who.name, place: placeName(court, 'feed.aSpotAt') }),
    // A named spot doesn't say its sport; an unnamed one already did in the title.
    subtitle: court?.name ? `${sportLabel(court.sport)} · ${ago}` : ago,
    target: { screen: 'court', courtId },
  };
}

/** "Open hour starts in 30 minutes" before it, "is on" during it, "was at 18:00" after. */
export function openHourText(court: Court | undefined, courtId: string, startsAt: number, at: number, now: number): FeedText {
  const subtitle = `${placeName(court)} · ${timeAgo(at, now)}`;
  const target: FeedTarget = { screen: 'court', courtId };
  const endsAt = startsAt + OPEN_HOUR_MINUTES * MINUTE;
  if (now >= endsAt) return { title: t('openHour.wasAt', { time: formatTime(startsAt) }), subtitle, target };
  if (now >= startsAt) return { title: t('openHour.onNow'), subtitle, target };
  const minutes = Math.ceil((startsAt - now) / MINUTE);
  if (minutes > 60) return { title: t('openHour.atTime', { time: formatTime(startsAt) }), subtitle, target };
  return { title: t('openHour.startsIn', { count: minutes }), subtitle, target };
}

/** "Quest done: visit 3 different spots" (German keeps the capital). */
export function questName(questId: QuestId | undefined): string {
  if (!questId) return t('feed.aQuest');
  const title = questTitle(questId);
  return currentLang() === 'en' ? title.charAt(0).toLocaleLowerCase('en-GB') + title.slice(1) : title;
}

export function questDoneText(questId: QuestId, coins: number): FeedText {
  return { title: t('feed.questDone', { name: questName(questId) }), subtitle: t('feed.youEarned', { count: coins }) };
}

/** "Lena confirmed your result" / "2 : 1 · 35 coins added · yesterday". */
export function resultConfirmedText(game: Game | undefined, gameId: string, meId: string, coins: number, at: number, now: number): FeedText {
  const target: FeedTarget = { screen: 'result', gameId };
  const ago = timeAgo(at, now);
  if (!game) return { title: t('feed.resultConfirmed'), subtitle: ago, target };
  const parts: string[] = [];
  const score = confirmedScore(game);
  if (score) {
    const { mine, theirs } = scoreFor(game, score, meId);
    parts.push(`${mine} : ${theirs}`);
  }
  if (coins > 0) parts.push(t('feed.coinsAdded', { count: coins }));
  parts.push(ago);
  return { title: t('feed.confirmedYours', { name: opponentOf(game, meId).name }), subtitle: parts.join(' · '), target };
}

export function resultDisputedText(game: Game | undefined, gameId: string, meId: string, at: number, now: number): FeedText {
  const ago = timeAgo(at, now);
  const subtitle = game ? t('feed.differentScore', { name: opponentOf(game, meId).name, ago }) : ago;
  return { title: t('feed.scoresDontMatch'), subtitle, target: { screen: 'dispute', gameId } };
}

/** "Schwabing took Theresienwiese". */
export function spotTakenText(court: Court | undefined, courtId: string, to: DistrictId, from: DistrictId | undefined): FeedText {
  const subtitle = from ? t('feed.heldBefore', { district: districtById(from).short }) : t('feed.winItForTeam');
  return {
    title: t('feed.spotTaken', { district: districtById(to).short, place: placeName(court, 'feed.aSpotObject') }),
    subtitle,
    target: { screen: 'court', courtId },
  };
}

export function weeklyRecapText(weekStart: number, at: number, now: number): FeedText {
  return {
    title: t('feed.recapReady'),
    subtitle: t('feed.weekOf', { date: shortDate(weekStart), ago: timeAgo(at, now) }),
    target: { screen: 'recap', week: berlinWeek(weekStart) },
  };
}

export type AnswerRefusal = 'not-found' | 'expired' | 'already-answered' | 'needs-profile';

const ANSWER_REFUSALS: Record<AnswerRefusal, Key> = {
  'not-found': 'refusal.requestGone',
  expired: 'refusal.requestClosed',
  'already-answered': 'refusal.alreadyAnswered',
  'needs-profile': 'refusal.needsProfile',
};

/** Toast text when Accept / Not now can't go through. */
export function answerRefusalText(reason: AnswerRefusal): string {
  return t(ANSWER_REFUSALS[reason]);
}

/** Footer of the feed: what the notification settings currently let through. */
export function notificationSettingsLine(settings: Pick<Settings, 'requests' | 'reminders'>): string {
  if (settings.requests && settings.reminders) return t('feed.settingsBothOn');
  if (settings.requests) return t('feed.settingsRequestsOnly');
  if (settings.reminders) return t('feed.settingsRemindersOnly');
  return t('feed.settingsBothOff');
}
