/**
 * The Monday recap of a week, for your district and home spot. Pure.
 *
 * Built from the week's check-ins and community points: visits, new buddies,
 * spots held, the busiest spot, how the district ranked in Munich, and your
 * own part. The words are templates for now; the brief's AI reporter would
 * write them from the same numbers. TODO(backend): weekly job + AI text.
 */
import type { CheckIn } from '@/features/community/types';
import { berlinWeek, berlinWeekStart, counted, type GamePoints } from '@/features/points/rules';
import { cityDistricts } from '@/features/points/standings';

export type RecapInput<D> = {
  /** Berlin week number the recap is about (usually last week). */
  week: number;
  district: D;
  districtName: string;
  districtOf: (courtId: string) => D | undefined;
  /** Short district name, for the headline ("Schwabing, schau her!"). */
  nameOf: (district: D) => string;
  checkIns: readonly CheckIn[];
  records: readonly GamePoints[];
  /** courtId → the district that held it that week. */
  holders: ReadonlyMap<string, D>;
  meId: string;
};

export type Recap = {
  week: number;
  weekStart: number;
  visits: number;
  newBuddies: number;
  spotsHeld: number;
  /** Busiest spot in the district (most visits); undefined in a quiet week. */
  spotOfWeek?: string;
  /** 1-based rank of the district by the week's community points; undefined when nobody scored. */
  rank?: number;
  headline: string;
  body: string;
  /** Newcomers' first games, if any. */
  goodNews?: string;
  myPoints: number;
  myWelcomes: number;
};

const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth'];

export function weeklyRecap<D>(input: RecapInput<D>): Recap {
  const { week, district, districtOf, checkIns, records, meId } = input;
  const weekStart = berlinWeekStart(week);
  const inWeek = (ms: number) => berlinWeek(ms) === week;
  const ours = (courtId: string) => districtOf(courtId) === district;

  // Visits: one per person, spot and day, verified check-ins only.
  const visitKeys = new Set<string>();
  const visitsBySpot = new Map<string, number>();
  for (const c of checkIns) {
    if (!c.verified || !inWeek(c.createdAt) || !ours(c.courtId)) continue;
    const key = `${c.user.id}|${c.courtId}|${Math.floor((c.createdAt - weekStart) / 86400000)}`;
    if (visitKeys.has(key)) continue;
    visitKeys.add(key);
    visitsBySpot.set(c.courtId, (visitsBySpot.get(c.courtId) ?? 0) + 1);
  }
  const spotOfWeek = [...visitsBySpot].sort((a, b) => b[1] - a[1])[0]?.[0];

  // New buddies (pairs) and newcomers' first games in the district's counted games.
  let newBuddyLines = 0;
  let firstGames = 0;
  let myPoints = 0;
  let myWelcomes = 0;
  const weekGames = counted(records).filter((r) => inWeek(r.at));
  for (const r of weekGames) {
    for (const p of r.players) {
      if (p.userId === meId) {
        myPoints += p.total;
        myWelcomes += p.lines.filter((l) => l.reason === 'welcome').length;
      }
      if (!ours(r.courtId)) continue;
      newBuddyLines += p.lines.filter((l) => l.reason === 'new-buddy').length;
      firstGames += p.lines.filter((l) => l.reason === 'first-visit').length;
    }
  }
  const newBuddies = Math.round(newBuddyLines / 2);
  const spotsHeld = [...input.holders.values()].filter((d) => d === district).length;

  const ranking = cityDistricts(weekGames, districtOf, { from: weekStart, to: berlinWeekStart(week + 1) });
  const mine = ranking.find((r) => r.district === district);
  const rank = mine && mine.points > 0 ? mine.rank : undefined;
  const leader = ranking[0];

  return {
    week,
    weekStart,
    visits: visitKeys.size,
    newBuddies,
    spotsHeld,
    spotOfWeek,
    rank,
    headline: headline(input.districtName, rank, leader && leader.district !== district ? input.nameOf(leader.district) : undefined),
    body: body(input.districtName, visitKeys.size, newBuddies),
    goodNews:
      firstGames > 0
        ? `${firstGames} ${firstGames === 1 ? 'person' : 'people'} played their very first game in ${input.districtName} this week.`
        : undefined,
    myPoints,
    myWelcomes,
  };
}

function headline(name: string, rank: number | undefined, leader: string | undefined): string {
  if (rank === undefined) return `A quiet week in ${name}. Next week is yours!`;
  if (rank === 1) return `${name} tops Munich this week!`;
  const place = ORDINAL[rank - 1] ? `${ORDINAL[rank - 1]} place` : `place ${rank}`;
  return leader ? `${name} grabs ${place}. ${leader}, schau her!` : `${name} grabs ${place}.`;
}

function body(name: string, visits: number, newBuddies: number): string {
  if (visits === 0) return `Servus ${name}! Nobody checked in this week. One game at your home spot gets things going.`;
  const buddies = newBuddies === 1 ? '1 new buddy' : `${newBuddies} new buddies`;
  return `Servus ${name}! Your regulars turned up ${visits} ${visits === 1 ? 'time' : 'times'} this week and met ${buddies}.`;
}
