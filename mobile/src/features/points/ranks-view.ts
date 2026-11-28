/**
 * What the Ranks tab shows for each scope (design "18 Ranks: local and
 * beyond"): a head card with your place, the rows, and a footnote. Pure; the
 * standings come from standings.ts.
 *
 * Rows are bounded to BOARD_SIZE; your own row is added below when it's
 * further down, so you always see where you (or your spot, or your district)
 * stand.
 */
import { BOARD_SIZE, formatPoints } from '@/features/coins/ranks-board';
import type { DistrictRow, PlayerRow, SpotRow } from '@/features/points/standings';

export type RankScope = 'spot' | 'district' | 'city';

export type ScopeRow = {
  id: string;
  rank: number;
  name: string;
  /** "14 buddies · 5 spots", "23 regulars · 412 points", "14 spots · 212 regulars". */
  meta: string;
  points: string;
  mine: boolean;
};

export type ScopeView = {
  head: { label: string; title: string; note: string; place?: number };
  rows: ScopeRow[];
  /** Your row when it's below the shown rows. */
  mineBelow?: ScopeRow;
  foot: string;
};

const oneDecimal = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const roundOne = (n: number) => Math.round(n * 10) / 10;

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function bounded(rows: ScopeRow[]): Pick<ScopeView, 'rows' | 'mineBelow'> {
  const mineIndex = rows.findIndex((r) => r.mine);
  return { rows: rows.slice(0, BOARD_SIZE), mineBelow: mineIndex >= BOARD_SIZE ? rows[mineIndex] : undefined };
}

/** "Regulars at Westpark tables": who met the most different people. */
export function spotScope(standings: readonly PlayerRow[], spotName: string, nameOf: (userId: string) => string, meId: string): ScopeView {
  const rows = standings.map((s) => ({
    id: s.userId,
    rank: s.rank,
    name: nameOf(s.userId),
    meta: `${count(s.buddies, 'buddy', 'buddies')} · ${count(s.spots, 'spot', 'spots')}`,
    points: formatPoints(s.points),
    mine: s.userId === meId,
  }));
  const place = standings.find((s) => s.userId === meId)?.rank;
  return {
    head: { label: 'Regulars at', title: spotName, note: 'Who met the most different people', place },
    ...bounded(rows),
    foot: 'Counts different buddies and spots this season, not wins.',
  };
}

/** "Spots in Sendling": points per active regular, so a small spot can win too. */
export function districtScope(
  standings: readonly SpotRow[],
  districtName: string,
  courtName: (courtId: string) => string,
  homeId: string | undefined,
): ScopeView {
  const rows = standings.map((s) => ({
    id: s.courtId,
    rank: s.rank,
    name: courtName(s.courtId),
    meta: `${count(s.regulars, 'regular', 'regulars')} · ${count(s.total, 'point', 'points')}`,
    points: oneDecimal.format(s.points),
    mine: s.courtId === homeId,
  }));
  const home = standings.find((s) => s.courtId === homeId);
  return {
    head: { label: 'Spots in', title: districtName, note: districtNote(standings, home), place: home?.rank },
    ...bounded(rows),
    foot: 'Points per active regular, so a small spot can win too.',
  };
}

function districtNote(standings: readonly SpotRow[], home: SpotRow | undefined): string {
  if (!home) return 'Play at your home spot to put it on the board';
  if (home.rank === 1) return 'Your home spot leads the district';
  // From the rounded numbers on the rows, so the note matches what the list shows.
  const behind = roundOne(standings[0].points) - roundOne(home.points);
  return `Your home spot is ${oneDecimal.format(behind)} points per regular behind first place`;
}

/** "Districts of Munich": by the points earned at their spots. */
export function cityScope<D>(
  standings: readonly DistrictRow<D>[],
  districtName: (district: D) => string,
  myDistrict: D | undefined,
  season: { number: number; daysLeft: number },
): ScopeView {
  const rows = standings.map((s) => ({
    id: String(s.district),
    rank: s.rank,
    name: districtName(s.district),
    meta: `${count(s.spots, 'spot', 'spots')} · ${count(s.regulars, 'regular', 'regulars')}`,
    points: formatPoints(s.points),
    mine: myDistrict !== undefined && s.district === myDistrict,
  }));
  const mine = myDistrict === undefined ? undefined : standings.find((s) => s.district === myDistrict);
  const ends = season.daysLeft === 1 ? 'ends tomorrow' : `ends in ${season.daysLeft} days`;
  return {
    head: { label: 'Districts of', title: 'Munich', note: cityNote(standings, mine, myDistrict, districtName), place: mine?.rank },
    ...bounded(rows),
    foot: `Districts with points this season. Season ${season.number} ${ends}.`,
  };
}

function cityNote<D>(
  standings: readonly DistrictRow<D>[],
  mine: DistrictRow<D> | undefined,
  myDistrict: D | undefined,
  districtName: (district: D) => string,
): string {
  if (myDistrict === undefined) return 'Sign in and pick a district to score for a team';
  const name = districtName(myDistrict);
  if (!mine) return `${name} has no points yet this season`;
  if (mine.rank === 1) return `${name} leads Munich`;
  return `${name} is ${formatPoints(standings[0].points - mine.points)} points behind first place`;
}
