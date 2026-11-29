/** Shared ranking helper for the standings in features/points/standings.ts. Pure. */

/** Equal points share a rank (1, 2, 2, 4). `sorted` must be ordered by points, descending. */
export function withSharedRanks<T extends { points: number }>(sorted: T[]): (T & { rank: number })[] {
  const out: (T & { rank: number })[] = [];
  sorted.forEach((row, i) => {
    const prev = out[i - 1];
    out.push({ ...row, rank: prev && prev.points === row.points ? prev.rank : i + 1 });
  });
  return out;
}
