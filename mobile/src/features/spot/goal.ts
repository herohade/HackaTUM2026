/**
 * A spot's weekly shared goal, in community points (README, "Fair play":
 * "Spot goals. When a spot reaches its weekly goal, every regular gets the
 * cosmetic"). Pure.
 *
 * Progress is every community point earned at the spot this Berlin week: both
 * players' points of each counted game there, plus the spot's welcome bonus.
 * The points already reward variety (features/points/rules.ts), so two friends
 * farming each other can't fill the goal on their own.
 *
 * The goal is set from the spot's previous weeks, so it never moves during a
 * week: a bit more than its recent average, rounded up to a round number,
 * never below GOAL_MIN.
 */
import { berlinWeek, counted, type GamePoints } from '@/features/points/rules';

/** Smallest goal, also for a brand-new spot. */
export const GOAL_MIN = 60;
/** Goals are multiples of this. */
export const GOAL_STEP = 10;
/** This week's goal: the recent weekly average times this. */
export const GOAL_STRETCH = 1.1;
/** Next week's goal after reaching this one: this week's goal times this. */
export const GOAL_GROWTH = 1.15;
/** How many previous weeks set the average. */
export const LOOKBACK_WEEKS = 4;

export type SpotGoal = {
  /** Berlin week number (features/points/rules.ts `berlinWeek`). */
  week: number;
  /** Community points earned at the spot this week so far. */
  points: number;
  goal: number;
  reached: boolean;
  /** 0…1 for the progress bar. */
  progress: number;
  /** What next week's goal becomes once this one is reached. */
  next: number;
};

const roundUp = (n: number) => Math.max(GOAL_MIN, Math.ceil(n / GOAL_STEP) * GOAL_STEP);

/** Community points earned at `courtId` in Berlin week `week`. */
export function spotPointsInWeek(records: readonly GamePoints[], courtId: string, week: number): number {
  let sum = 0;
  for (const r of counted(records)) {
    if (r.courtId !== courtId || berlinWeek(r.at) !== week) continue;
    sum += r.players[0].total + r.players[1].total + r.spotBonus;
  }
  return sum;
}

/** How many different people played a counted game at `courtId` in Berlin week `week`. */
export function spotPlayersInWeek(records: readonly GamePoints[], courtId: string, week: number): number {
  const players = new Set<string>();
  for (const r of counted(records)) {
    if (r.courtId !== courtId || berlinWeek(r.at) !== week) continue;
    for (const p of r.players) players.add(p.userId);
  }
  return players.size;
}

/** The goal for `week`, from the LOOKBACK_WEEKS before it (weeks without any points don't drag it down). */
export function weeklyGoal(records: readonly GamePoints[], courtId: string, week: number): number {
  const previous: number[] = [];
  for (let w = week - LOOKBACK_WEEKS; w < week; w++) {
    const points = spotPointsInWeek(records, courtId, w);
    if (points > 0) previous.push(points);
  }
  if (previous.length === 0) return GOAL_MIN;
  const average = previous.reduce((a, b) => a + b, 0) / previous.length;
  return roundUp(average * GOAL_STRETCH);
}

export function nextGoal(goal: number): number {
  return roundUp(goal * GOAL_GROWTH);
}

export function spotGoal(records: readonly GamePoints[], courtId: string, now: number): SpotGoal {
  const week = berlinWeek(now);
  const points = spotPointsInWeek(records, courtId, week);
  const goal = weeklyGoal(records, courtId, week);
  return { week, points, goal, reached: points >= goal, progress: Math.min(1, points / goal), next: nextGoal(goal) };
}
