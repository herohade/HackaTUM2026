/**
 * The result with a regular buddy (design "15 Result with a regular buddy"):
 * your second or later counted game with the same person this week. Pure.
 *
 * Wording follows README "Fair play": a new buddy is a bonus, a repeat is
 * never a penalty. Coins are unchanged; only community points follow the
 * weekly rule (rules.ts, POINTS.repeatShare).
 */
import type { PlayerPoints, PointsLine } from '@/features/points/rules';
import type { MyGamePoints } from '@/features/points/standings';

/** Shown instead of the regular result when this is not your first counted game with them this week. */
export function isRepeatThisWeek(mine: PlayerPoints | undefined): mine is PlayerPoints {
  return mine !== undefined && mine.gameOfWeek >= 2;
}

/** The weekly rule's share of one game: the 'game' line, after the daily cap. */
export function gameLine(lines: readonly PointsLine[]): number {
  return lines.find((l) => l.reason === 'game')?.amount ?? 0;
}

export type WeekStep = { key: string; label: string; value: string; now: boolean };

/** At most this many tiles: the first games of the week, then the one just played. */
const MAX_STEPS = 3;

/**
 * "Game 1 +10 · Game 2 +5 · Game 3, now: coins only". `week` is your counted
 * games with this buddy this week, oldest first, including the current one.
 */
export function weekSteps(week: readonly MyGamePoints[], currentGameId: string): WeekStep[] {
  const current = week.find((g) => g.gameId === currentGameId);
  const earlier = week.filter((g) => g.gameId !== currentGameId);
  const shown = current ? [...earlier.slice(0, MAX_STEPS - 1), current] : earlier.slice(0, MAX_STEPS);
  return shown.map((g) => {
    const now = g.gameId === currentGameId;
    const amount = gameLine(g.lines);
    return {
      key: g.gameId,
      label: now ? `Game ${g.gameOfWeek}, now` : `Game ${g.gameOfWeek}`,
      value: amount > 0 ? `+${amount}` : 'coins only',
      now,
    };
  });
}

/** The line under "You and Lena this week". */
export function repeatIntro(mine: PlayerPoints): string {
  if (gameLine(mine.lines) > 0) {
    return "Your first game together this week counted in full and this one adds a little more. After that it's just for fun.";
  }
  return "Your first games together counted for the community. Now it's just for fun, and that's fine.";
}
