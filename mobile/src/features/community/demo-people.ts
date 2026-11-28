/**
 * The demo's people and open hours, used by seedDemoData in store.ts. Pure.
 * TODO(backend): delete together with the demo section of store.ts.
 */
import type { Weekday } from '@/features/community/open-hours';
import type { User } from '@/features/community/types';
import type { DistrictId } from '@/features/districts/districts';

export const NAMES = [
  'Lena', 'Max', 'Aylin', 'Jonas', 'Sophie', 'Luca', 'Mia', 'Elias', 'Hanna', 'Noah', 'Emre', 'Clara',
  'Felix', 'Yara', 'Paul', 'Ida', 'Mateo', 'Greta', 'Ben', 'Selin', 'Anton', 'Lea', 'Karim', 'Frieda',
];
/** Each demo person's team, fixed so the demo map looks the same every time. Mostly central districts. */
const DEMO_DISTRICTS: DistrictId[] = [1, 3, 2, 5, 6, 4, 9, 1, 3, 17, 2, 25, 8, 5, 3, 1, 4, 2, 6, 9, 1, 13, 3, 2];
/** Open hours for the demo courts: weekday (0 = Sunday) and hour. */
export const DEMO_OPEN_HOURS: [Weekday, number][] = [[4, 18], [2, 18], [6, 11], [3, 17], [5, 18], [0, 15], [1, 18], [4, 19]];

export const person = (i: number): User => {
  const k = i % NAMES.length;
  return { id: `demo-${k}`, name: NAMES[k], district: DEMO_DISTRICTS[k] };
};

/** Small deterministic random generator, so the demo looks the same every time. */
export function seededRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
