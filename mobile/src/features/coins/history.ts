/** Everything coins, quests and standings are computed from. Pure. */
import type { OpenHour } from '@/features/community/open-hours';
import type { CheckIn, User } from '@/features/community/types';
import type { Game } from '@/features/games/results';

export type History = {
  checkIns: CheckIn[];
  games: Game[];
  /** courtId → its weekly open hour. */
  openHours: Record<string, OpenHour>;
};

/** Only the parts of the history that involve one player. */
export function historyOf(history: History, userId: string): History {
  return {
    checkIns: history.checkIns.filter((c) => c.user.id === userId),
    games: history.games.filter((g) => g.players.some((p) => p.id === userId)),
    openHours: history.openHours,
  };
}

/** userId → the most recent way we've seen them (name, district). */
export function usersById(history: History): Map<string, User> {
  const out = new Map<string, User>();
  const latest = new Map<string, number>();
  const seen = (u: User, at: number) => {
    if ((latest.get(u.id) ?? -Infinity) <= at) {
      out.set(u.id, u);
      latest.set(u.id, at);
    }
  };
  for (const c of history.checkIns) seen(c.user, c.createdAt);
  for (const g of history.games) for (const p of g.players) seen(p, g.createdAt);
  return out;
}
