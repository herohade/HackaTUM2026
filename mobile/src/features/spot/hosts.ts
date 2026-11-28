/**
 * Hosts: "The most active regulars become hosts" (README, "Fair play"). Pure.
 *
 * A spot's hosts this season are its top HOSTS_PER_SEASON regulars by season
 * community points (features/points/standings.ts `spotRegulars`, which already
 * ranks by variety, not wins or game count). Hosting is a job, not a perk: it
 * unlocks the host tools (open hour, pinned note, welcoming newcomers,
 * checking repair reports) and takes nothing away from anyone else.
 */
import type { PlayerRow } from '@/features/points/standings';

export const HOSTS_PER_SEASON = 3;

/** The spot's hosts, best first. Nobody with 0 points hosts. */
export function hostsOf(regulars: readonly PlayerRow[]): PlayerRow[] {
  return regulars.filter((r) => r.points > 0).slice(0, HOSTS_PER_SEASON);
}

export function isHost(regulars: readonly PlayerRow[], userId: string): boolean {
  return hostsOf(regulars).some((r) => r.userId === userId);
}
