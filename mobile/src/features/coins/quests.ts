/**
 * Weekly quests (Monday to Sunday). Pure. Each quest counts "progress events"
 * in the week; it is done when the count reaches the target, at the time of
 * the event that got it there.
 */
import type { History } from '@/features/coins/history';
import { openHourOverlap } from '@/features/community/open-hours';
import { opponentOf, playedAt } from '@/features/games/results';
import { t } from '@/features/i18n';
import { WEEK } from '@/features/time/week';

export type QuestId = 'visit-spots' | 'new-buddies' | 'open-hour';

export type Quest = { id: QuestId; target: number; reward: number };

export const QUESTS: readonly Quest[] = [
  { id: 'visit-spots', target: 3, reward: 40 },
  { id: 'new-buddies', target: 5, reward: 60 },
  { id: 'open-hour', target: 1, reward: 25 },
];

/** "Visit 3 different spots", in the current language. */
export function questTitle(id: QuestId): string {
  return t(`quest.${id}`);
}

export type QuestProgress = Quest & {
  /** Progress events this week, capped at the target. */
  count: number;
  /** 0 to 1, for progress rings. */
  fraction: number;
  done: boolean;
  completedAt?: number;
};

/**
 * `history` should already be narrowed to the player (see `historyOf`).
 * Nothing counts before it happened: a check-in planned to run into an open
 * hour completes that quest only once the open hour has started (`now`).
 */
export function weeklyQuests(userId: string, history: History, weekStart: number, now: number): QuestProgress[] {
  const weekEnd = weekStart + WEEK;
  const inWeek = (at: number) => at >= weekStart && at < weekEnd;
  return QUESTS.map((quest) => progress(quest, eventsFor(quest.id, userId, history, inWeek, now)));
}

function progress(quest: Quest, events: number[]): QuestProgress {
  const sorted = [...events].sort((a, b) => a - b);
  const count = Math.min(sorted.length, quest.target);
  const done = sorted.length >= quest.target;
  return {
    ...quest,
    count,
    fraction: count / quest.target,
    done,
    ...(done ? { completedAt: sorted[quest.target - 1] } : {}),
  };
}

function eventsFor(id: QuestId, userId: string, history: History, inWeek: (at: number) => boolean, now: number): number[] {
  if (id === 'visit-spots') return firstVisitPerCourt(userId, history, inWeek);
  if (id === 'new-buddies') return firstGamePerNewOpponent(userId, history, inWeek);
  return openHourVisits(userId, history, inWeek, now);
}

/** One event per distinct court with a verified check-in this week. */
function firstVisitPerCourt(userId: string, history: History, inWeek: (at: number) => boolean): number[] {
  const first = new Map<string, number>();
  for (const c of history.checkIns) {
    if (c.user.id !== userId || !c.verified || !inWeek(c.createdAt)) continue;
    first.set(c.courtId, Math.min(first.get(c.courtId) ?? Infinity, c.createdAt));
  }
  return [...first.values()];
}

/** One event per opponent whose first-ever game with you falls in this week. */
function firstGamePerNewOpponent(userId: string, history: History, inWeek: (at: number) => boolean): number[] {
  const first = new Map<string, number>();
  for (const g of history.games) {
    const at = playedAt(g);
    if (at === undefined || !g.players.some((p) => p.id === userId)) continue;
    const other = opponentOf(g, userId).id;
    first.set(other, Math.min(first.get(other) ?? Infinity, at));
  }
  return [...first.values()].filter(inWeek);
}

/**
 * One event per verified stay that overlapped a court's open hour this week.
 * A running check-in counts only up to `now`, so a stay planned into the open
 * hour (or one left before it began) never credits coins that would later
 * disappear.
 */
function openHourVisits(userId: string, history: History, inWeek: (at: number) => boolean, now: number): number[] {
  const out: number[] = [];
  for (const c of history.checkIns) {
    const oh = history.openHours[c.courtId];
    if (c.user.id !== userId || !c.verified || !oh) continue;
    const at = openHourOverlap(oh, c.createdAt, Math.min(c.until, now));
    if (at !== undefined && at <= now && inWeek(at)) out.push(at);
  }
  return out;
}
