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
import { numberFormat, t } from '@/features/i18n';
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

const oneDecimal = { format: (n: number) => numberFormat({ minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n) };

const roundOne = (n: number) => Math.round(n * 10) / 10;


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
    meta: `${t('ranks.buddies', { count: s.buddies })} · ${t('ranks.spots', { count: s.spots })}`,
    points: formatPoints(s.points),
    mine: s.userId === meId,
  }));
  const place = standings.find((s) => s.userId === meId)?.rank;
  return {
    head: { label: t('ranks.regularsAt'), title: spotName, note: t('ranks.spotNote'), place },
    ...bounded(rows),
    foot: t('ranks.spotFoot'),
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
    meta: `${t('ranks.regulars', { count: s.regulars })} · ${t('wallet.points', { count: s.total })}`,
    points: oneDecimal.format(s.points),
    mine: s.courtId === homeId,
  }));
  const home = standings.find((s) => s.courtId === homeId);
  return {
    head: { label: t('ranks.spotsIn'), title: districtName, note: districtNote(standings, home), place: home?.rank },
    ...bounded(rows),
    foot: t('ranks.districtFoot'),
  };
}

function districtNote(standings: readonly SpotRow[], home: SpotRow | undefined): string {
  if (!home) return t('ranks.playAtHome');
  if (home.rank === 1) return t('ranks.homeLeads');
  // From the rounded numbers on the rows, so the note matches what the list shows.
  const behind = roundOne(standings[0].points) - roundOne(home.points);
  return t('ranks.homeBehind', { points: oneDecimal.format(behind) });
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
    meta: `${t('ranks.spots', { count: s.spots })} · ${t('ranks.regulars', { count: s.regulars })}`,
    points: formatPoints(s.points),
    mine: myDistrict !== undefined && s.district === myDistrict,
  }));
  const mine = myDistrict === undefined ? undefined : standings.find((s) => s.district === myDistrict);
  const ends = t('ranks.seasonEnds', { count: season.daysLeft });
  return {
    head: { label: t('ranks.districtsOf'), title: t('ranks.munich'), note: cityNote(standings, mine, myDistrict, districtName), place: mine?.rank },
    ...bounded(rows),
    foot: t('ranks.cityFoot', { season: season.number, ends }),
  };
}

function cityNote<D>(
  standings: readonly DistrictRow<D>[],
  mine: DistrictRow<D> | undefined,
  myDistrict: D | undefined,
  districtName: (district: D) => string,
): string {
  if (myDistrict === undefined) return t('ranks.signInDistrict');
  const name = districtName(myDistrict);
  if (!mine) return t('ranks.noPointsYet', { name });
  if (mine.rank === 1) return t('ranks.leadsMunich', { name });
  return t('ranks.behind', { name, points: formatPoints(standings[0].points - mine.points) });
}
