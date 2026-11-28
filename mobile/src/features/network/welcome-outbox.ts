/**
 * What you did since the connection dropped: the "saved, waiting to send" list
 * on the offline screen. Pure.
 *
 * TODO(backend): today everything lives on this phone, so nothing is really
 * queued; with a server these are the writes waiting to be sent. Covers the two
 * kinds the design shows (check-ins and ranked results); joins, votes, matches
 * and friendly games aren't listed.
 */
import type { CheckIn, User } from '@/features/community/types';
import { opponentOf, scoreFor, type Game } from '@/features/games/results';

export type OutboxItem =
  | { kind: 'check-in'; key: string; courtId: string; at: number }
  | { kind: 'result'; key: string; gameId: string; opponent: User; mine: number; theirs: number; at: number };

/** Your check-ins and result entries made at or after `offlineSince`, oldest first (send order). */
export function offlineOutbox(
  offlineSince: number | null,
  checkIns: readonly CheckIn[],
  games: readonly Game[],
  meId: string,
): OutboxItem[] {
  if (offlineSince === null) return [];
  const items: OutboxItem[] = [];
  for (const c of checkIns) {
    if (c.user.id !== meId || c.createdAt < offlineSince) continue;
    items.push({ kind: 'check-in', key: `check-in-${c.id}`, courtId: c.courtId, at: c.createdAt });
  }
  for (const g of games) {
    if (g.result.kind !== 'ranked') continue;
    const entry = g.result.entries.find((e) => e.by === meId);
    if (!entry || entry.at < offlineSince) continue;
    const { mine, theirs } = scoreFor(g, entry.score, meId);
    items.push({ kind: 'result', key: `result-${g.id}`, gameId: g.id, opponent: opponentOf(g, meId), mine, theirs, at: entry.at });
  }
  return items.sort((a, b) => a.at - b.at);
}
