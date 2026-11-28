/**
 * Demo mode only: games among the demo regulars, so the Ranks scopes and the
 * new-buddy rule have history to work with. Pure.
 *
 * On each court and day, the people who checked in there are paired up in
 * order of arrival and play one confirmed game. The demo's check-ins are
 * random hours, so the pairs get a short check-in together for the game.
 *
 * TODO(backend): delete together with the demo seed in community/store.ts.
 */
import { berlinDay, type PointsCheckIn, type PointsGame } from '@/features/points/rules';

const GAME_MS = 20 * 60_000;

export function demoGames(checkIns: readonly PointsCheckIn[], before: number): { games: PointsGame[]; presence: PointsCheckIn[] } {
  const visits = new Map<string, PointsCheckIn[]>();
  for (const c of checkIns) {
    if (!c.verified || c.until > before) continue;
    const key = `${c.courtId}@${berlinDay(c.from)}`;
    visits.set(key, [...(visits.get(key) ?? []), c]);
  }

  const games: PointsGame[] = [];
  const presence: PointsCheckIn[] = [];
  for (const [key, day] of visits) {
    const byArrival = [...day].sort((a, b) => a.from - b.from);
    for (let i = 0; i + 1 < byArrival.length; i += 2) {
      const [a, b] = [byArrival[i], byArrival[i + 1]];
      if (a.userId === b.userId) continue;
      const startedAt = b.from;
      const playedAt = startedAt + GAME_MS;
      games.push({ id: `demo-game:${key}:${i}`, courtId: a.courtId, players: [a.userId, b.userId], startedAt, playedAt, confirmed: true });
      for (const userId of [a.userId, b.userId]) presence.push({ userId, courtId: a.courtId, from: startedAt, until: playedAt, verified: true });
    }
  }
  return { games, presence };
}
