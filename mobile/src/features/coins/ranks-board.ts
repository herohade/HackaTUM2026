/** Number formatting shared by the Ranks tab and the wallet. Pure. */

/** Rows shown per Ranks scope. Bounded so a city with hundreds of spots still renders a short list. */
export const BOARD_SIZE = 10;

const pointsFormat = new Intl.NumberFormat('en-GB');

/** "1,240" */
export function formatPoints(points: number): string {
  return pointsFormat.format(points);
}

/** "1st", "2nd", "3rd", "11th", "22nd": for screen readers. */
export function ordinal(n: number): string {
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  const suffix: Record<number, string> = { 1: 'st', 2: 'nd', 3: 'rd' };
  return `${n}${suffix[n % 10] ?? 'th'}`;
}
