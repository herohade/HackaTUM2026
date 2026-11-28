/**
 * What each notification in the feed says and where tapping it goes. Pure;
 * the Notifications screen (components/home-notifications/*) renders it.
 * Items come from features/notifications (feed.ts lists the kinds).
 */
import { QUESTS, type QuestId } from '@/features/coins/quests';
import { OPEN_HOUR_MINUTES } from '@/features/community/open-hours';
import type { User } from '@/features/community/types';
import { formatTime, spotName } from '@/features/courts/format';
import type { Court, Sport } from '@/features/courts/osm';
import { SPORTS } from '@/features/courts/sports';
import { districtById, type DistrictId } from '@/features/districts/districts';
import { berlinWeek } from '@/features/points/rules';
import { timeLeft, type BuddyRequest, type RequestStatus } from '@/features/games/requests';
import { confirmedScore, opponentOf, scoreFor, type Game } from '@/features/games/results';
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

const weekdayName = new Intl.DateTimeFormat('en-GB', { weekday: 'long' });
const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

/** "just now", "2 min ago", "3 h ago", "yesterday", "Monday", "12 Nov". */
export function timeAgo(at: number, now: number): string {
  const elapsed = now - at;
  if (elapsed < MINUTE) return 'just now';
  if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)} min ago`;
  // Rounded because a day with a DST change is 23 or 25 hours long.
  const days = Math.round((startOfDay(now) - startOfDay(at)) / DAY);
  if (days === 0) return `${Math.floor(elapsed / HOUR)} h ago`;
  if (days === 1) return 'yesterday';
  if (days < 7) return weekdayName.format(at);
  return shortDate.format(at);
}

function placeName(court: Court | undefined): string {
  return court ? spotName(court) : 'a spot';
}

/** "Westpark tables · table tennis"; an unnamed spot already says its sport ("Table tennis in Altstadt"). */
function placeAndSport(court: Court | undefined, sport: Sport): string {
  const label = SPORTS[sport].label;
  if (court?.name) return `${court.name} · ${label.toLocaleLowerCase('en-GB')}`;
  return court ? spotName(court) : label;
}

/** The big purple card while a request can still be answered: "Jonas wants a game". */
export function pendingRequestText(request: BuddyRequest, court: Court | undefined, now: number): FeedText {
  const seconds = Math.ceil(timeLeft(request, now).seconds);
  return {
    title: `${request.from.name} wants a game`,
    subtitle: `${placeAndSport(court, request.sport)} · ${seconds} s left`,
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
  if (!request) return { title: 'Someone wanted a game', subtitle: ago };
  const title = `${request.from.name} wanted a game`;
  if (request.answer?.kind === 'accepted') {
    return { title, subtitle: `You said yes · ${ago}`, target: { screen: 'result', gameId: request.answer.gameId } };
  }
  const court: FeedTarget = { screen: 'court', courtId: request.courtId };
  if (status === 'declined') return { title, subtitle: `You said not now · ${ago}`, target: court };
  return { title, subtitle: `Missed · ${ago}`, target: court };
}

export function checkInText(who: User, court: Court | undefined, courtId: string, at: number, now: number): FeedText {
  const ago = timeAgo(at, now);
  return {
    title: `${who.name} checked in at ${placeName(court)}`,
    // A named spot doesn't say its sport; an unnamed one already did in the title.
    subtitle: court?.name ? `${SPORTS[court.sport].label} · ${ago}` : ago,
    target: { screen: 'court', courtId },
  };
}

/** "Open hour starts in 30 minutes" before it, "is on" during it, "was at 18:00" after. */
export function openHourText(court: Court | undefined, courtId: string, startsAt: number, at: number, now: number): FeedText {
  const subtitle = `${placeName(court)} · ${timeAgo(at, now)}`;
  const target: FeedTarget = { screen: 'court', courtId };
  const endsAt = startsAt + OPEN_HOUR_MINUTES * MINUTE;
  if (now >= endsAt) return { title: `Open hour was at ${formatTime(startsAt)}`, subtitle, target };
  if (now >= startsAt) return { title: 'Open hour is on right now', subtitle, target };
  const minutes = Math.ceil((startsAt - now) / MINUTE);
  if (minutes > 60) return { title: `Open hour at ${formatTime(startsAt)}`, subtitle, target };
  return { title: `Open hour starts in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`, subtitle, target };
}

export function questDoneText(questId: QuestId, coins: number): FeedText {
  const quest = QUESTS.find((q) => q.id === questId);
  const name = quest ? quest.title.charAt(0).toLocaleLowerCase('en-GB') + quest.title.slice(1) : 'a quest';
  return { title: `Quest done: ${name}`, subtitle: `You earned ${coins} coins` };
}

/** "Lena confirmed your result" / "2 : 1 · 35 coins added · yesterday". */
export function resultConfirmedText(game: Game | undefined, gameId: string, meId: string, coins: number, at: number, now: number): FeedText {
  const target: FeedTarget = { screen: 'result', gameId };
  const ago = timeAgo(at, now);
  if (!game) return { title: 'Your result was confirmed', subtitle: ago, target };
  const parts: string[] = [];
  const score = confirmedScore(game);
  if (score) {
    const { mine, theirs } = scoreFor(game, score, meId);
    parts.push(`${mine} : ${theirs}`);
  }
  if (coins > 0) parts.push(`${coins} coins added`);
  parts.push(ago);
  return { title: `${opponentOf(game, meId).name} confirmed your result`, subtitle: parts.join(' · '), target };
}

export function resultDisputedText(game: Game | undefined, gameId: string, meId: string, at: number, now: number): FeedText {
  const ago = timeAgo(at, now);
  const subtitle = game ? `${opponentOf(game, meId).name} entered a different score · ${ago}` : ago;
  return { title: "Your scores don't match", subtitle, target: { screen: 'dispute', gameId } };
}

/** "Schwabing took Theresienwiese". */
export function spotTakenText(court: Court | undefined, courtId: string, to: DistrictId, from: DistrictId | undefined): FeedText {
  const subtitle = from ? `${districtById(from).short} held it before. Win it back?` : 'Play there to win it for your team';
  return { title: `${districtById(to).short} took ${placeName(court)}`, subtitle, target: { screen: 'court', courtId } };
}

export function weeklyRecapText(weekStart: number, at: number, now: number): FeedText {
  return {
    title: 'Your weekly recap is ready',
    subtitle: `Week of ${shortDate.format(weekStart)} · ${timeAgo(at, now)}`,
    target: { screen: 'recap', week: berlinWeek(weekStart) },
  };
}

export type AnswerRefusal = 'not-found' | 'expired' | 'already-answered' | 'needs-profile';

const ANSWER_REFUSALS: Record<AnswerRefusal, string> = {
  'not-found': 'That request is gone.',
  expired: 'Too late, that request has closed.',
  'already-answered': 'You already answered that one.',
  'needs-profile': 'Sign in to play. It only takes a name and your district.',
};

/** Toast text when Accept / Not now can't go through. */
export function answerRefusalText(reason: AnswerRefusal): string {
  return ANSWER_REFUSALS[reason];
}

/** Footer of the feed: what the notification settings currently let through. */
export function notificationSettingsLine(settings: Pick<Settings, 'requests' | 'reminders'>): string {
  if (settings.requests && settings.reminders) return 'Match requests and open hour reminders are on.';
  if (settings.requests) return 'Match requests are on, open hour reminders are off.';
  if (settings.reminders) return 'Open hour reminders are on, match requests are off.';
  return 'Match requests and open hour reminders are off.';
}
