/** Number formatting shared by the Ranks tab and the wallet. Pure. */
import { currentLang, numberFormat } from '@/features/i18n';

/** Rows shown per Ranks scope. Bounded so a city with hundreds of spots still renders a short list. */
export const BOARD_SIZE = 10;

/** "1,240" / "1.240" */
export function formatPoints(points: number): string {
  return numberFormat().format(points);
}

/** "1st", "2nd", "3rd", "11th", "22nd" (German: "1.", "22."): for screen readers. */
export function ordinal(n: number): string {
  if (currentLang() === 'de') return `${n}.`;
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  const suffix: Record<number, string> = { 1: 'st', 2: 'nd', 3: 'rd' };
  return `${n}${suffix[n % 10] ?? 'th'}`;
}
