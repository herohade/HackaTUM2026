/**
 * How a game is scored, by sport. Pure; the server has the same rule in
 * server/src/app.ts (`isCompleteScore`), keep them in step.
 *
 * - Set sports (table tennis, tennis, volleyball): best of 3 sets; a decider
 *   after a dispute is one set. The score is sets won.
 * - Everything else (streetball, football, boules): one game, and the score
 *   is the points or goals each side got. Football can end in a draw.
 *
 * `Game.bestOf` stays 1 or 3 for every sport (the database keeps it); for a
 * points sport it doesn't change anything.
 */
import type { Sport } from '@/features/courts/osm';
import { t } from '@/features/i18n';

export const SET_SPORTS: readonly Sport[] = ['table_tennis', 'tennis', 'volleyball', 'beachvolleyball'];
/** Sports where a draw is a real result. */
const DRAW_SPORTS: readonly Sport[] = ['soccer'];
/** Highest points or goals one side can enter (a streetball game to 21 fits easily). */
export const MAX_POINTS = 199;

export type ScoreFormat =
  | { kind: 'sets'; bestOf: 1 | 3 }
  | { kind: 'points'; unit: 'goals' | 'points'; draws: boolean };

export function scoreFormat(sport: Sport, bestOf: 1 | 3): ScoreFormat {
  if (SET_SPORTS.includes(sport)) return { kind: 'sets', bestOf };
  return { kind: 'points', unit: sport === 'soccer' ? 'goals' : 'points', draws: DRAW_SPORTS.includes(sport) };
}

/** The most one side can have: the sets needed to win, or MAX_POINTS. */
export function maxScore(format: ScoreFormat): number {
  return format.kind === 'sets' ? Math.ceil(format.bestOf / 2) : MAX_POINTS;
}

/** One more or less on a stepper, kept between 0 and `maxScore`. */
export function stepScore(value: number, by: 1 | -1, format: ScoreFormat): number {
  return Math.min(maxScore(format), Math.max(0, value + by));
}

/**
 * A finished score. Sets: someone reached the sets needed to win, the other
 * didn't. Points: whole numbers in range, and a winner unless draws count.
 */
export function isFinishedScore(score: readonly [number, number], format: ScoreFormat): boolean {
  const [a, b] = score;
  if (!Number.isInteger(a) || !Number.isInteger(b) || Math.min(a, b) < 0) return false;
  if (format.kind === 'sets') {
    const toWin = maxScore(format);
    return Math.max(a, b) === toWin && Math.min(a, b) < toWin;
  }
  if (Math.max(a, b) > MAX_POINTS) return false;
  // 0:0 is a valid football result.
  return format.draws || a !== b;
}

/** "Best of 3", "Decider, one set", "One game". For tags and headers. */
export function formatLabel(format: ScoreFormat): string {
  if (format.kind === 'points') return t('format.oneGame');
  return format.bestOf === 1 ? t('format.decider') : t('format.bestOf', { n: format.bestOf });
}

/** The spoken unit for one side's score: "2 sets", "1 goal", "21 points". */
export function scoreUnit(format: ScoreFormat, value: number): string {
  const unit = format.kind === 'sets' ? 'format.sets' : format.unit === 'goals' ? 'format.goals' : 'format.points';
  return t(unit, { count: value });
}

/** What "Confirm result" waits for, for its hint. */
export function finishedScoreHint(format: ScoreFormat): string {
  if (format.kind === 'sets') return t('format.setsHint', { n: maxScore(format) });
  return format.draws ? t('format.bothHint') : t('format.noDrawHint');
}
