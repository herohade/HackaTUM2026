/**
 * The Munich court list behind GET /courts, cached in SQLite.
 *
 * Every app start used to send the full Overpass query from the phone (17–46 s,
 * and overpass-api.de asks an app's users for under ~100 queries a day). Now
 * the phone makes one cheap call to this backend, which asks Overpass itself at
 * most once a day and serves everyone else from the cache.
 *
 * The courts come from the same functions and city points the app uses:
 * `mobile/src/features/courts/osm.ts` has no runtime imports, so it runs under
 * Node's type stripping here too, and the phones see the same courts as the
 * snapshot script does.
 */
import { readFileSync } from 'node:fs';
import type { StatementSync } from 'node:sqlite';

import { tx, type Db } from './db.ts';
import {
  buildCourts,
  buildOverpassQuery,
  overpassFailure,
  OVERPASS_URLS,
  type Court,
  type CourtPoint,
  type OverpassResponse,
} from '../../mobile/src/features/courts/osm.ts';

export type { Court } from '../../mobile/src/features/courts/osm.ts';

/** How old the cache may get before the next request starts a refresh. */
const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;
/** The full query took 17–46 s on the public server (measured 2026-11-28). */
const FETCH_TIMEOUT_MS = 120_000;

/**
 * A file the app bundles (`npm run fetch-courts` in mobile/ writes both). The
 * snapshot is served until the first refresh lands, and for good if Overpass is
 * unreachable for that long; the city points are merged into every refresh.
 * The Docker image ships the files (see server/Dockerfile).
 */
function bundledJson<T>(name: string): T {
  try {
    return JSON.parse(readFileSync(new URL(`../../mobile/src/data/${name}`, import.meta.url), 'utf8')) as T;
  } catch {
    // Running without the app checkout next door (unusual): an empty list
    // makes GET /courts answer with nothing, and the app falls back to asking
    // Overpass itself.
    return [] as T;
  }
}
const SNAPSHOT = bundledJson<Court[]>('courts-snapshot.json');
const CITY_POINTS = bundledJson<CourtPoint[]>('city-courts.json');

/**
 * Asks the public Overpass server and merges the City of Munich playground
 * points, exactly like the app's use-courts.ts and mobile/scripts/fetch-courts.mjs.
 */
async function fetchFromOverpass(): Promise<Court[]> {
  for (const url of OVERPASS_URLS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'munich-sports-app/0.1 (HackaTUM 2026)',
        },
        body: new URLSearchParams({ data: buildOverpassQuery() }),
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as OverpassResponse;
      const failure = overpassFailure(json);
      // A timed-out query still answers 200, with only part of the courts.
      if (failure) throw new Error(`incomplete answer: ${failure}`);
      return buildCourts(json, CITY_POINTS);
    } catch (e) {
      console.warn(`Overpass ${url} failed (${e instanceof Error ? e.message : e}); trying the next mirror`);
    }
  }
  throw new Error('all Overpass mirrors failed');
}

export type CourtsCacheOptions = {
  /** How fresh courts arrive. The tests inject a fast fake; the default asks Overpass. */
  fetchCourts?: () => Promise<Court[]>;
  /** How old the cache may get before a background refresh starts (default 24 h). */
  ttlMs?: number;
};

export class CourtsCache {
  private readonly db: Db;
  private readonly fetchCourts: () => Promise<Court[]>;
  private readonly ttlMs: number;
  /** A refresh is running; don't start a second one from the next request. */
  private refreshing = false;
  private readonly readRow: StatementSync;
  private readonly writeRow: StatementSync;
  private readonly insertCourtRow: StatementSync;
  private readonly readFetchedAt: StatementSync;
  private index: { fetchedAt: number; byId: Map<string, Court> } | null = null;

  constructor(db: Db, opts: CourtsCacheOptions = {}) {
    this.db = db;
    this.fetchCourts = opts.fetchCourts ?? fetchFromOverpass;
    this.ttlMs = opts.ttlMs ?? DEFAULT_TTL_MS;
    this.readRow = db.prepare('select data, fetched_at as fetchedAt from courts_cache where id = 1');
    this.readFetchedAt = db.prepare('select fetched_at as fetchedAt from courts_cache where id = 1');
    this.writeRow = db.prepare(
      'insert into courts_cache (id, data, fetched_at) values (1, ?, ?) ' +
        'on conflict (id) do update set data = excluded.data, fetched_at = excluded.fetched_at',
    );
    this.insertCourtRow = db.prepare(
      'insert or ignore into courts (id, sport, name, lat, lon, created_at) values (?, ?, ?, ?, ?, ?)',
    );
  }

  /** What GET /courts serves: the cached list, or the bundled snapshot until the first refresh lands. */
  current(): { courts: Court[]; fetchedAt: number } {
    const row = this.readRow.get() as { data: string; fetchedAt: number } | undefined;
    if (row) return { courts: JSON.parse(row.data) as Court[], fetchedAt: row.fetchedAt };
    return { courts: SNAPSHOT, fetchedAt: 0 };
  }

  /** A court from the map data, or undefined when the data doesn't have this id. */
  find(id: string): Court | undefined {
    const fetchedAt = (this.readFetchedAt.get() as { fetchedAt: number } | undefined)?.fetchedAt ?? 0;
    // The list by id, rebuilt only when a refresh landed.
    if (!this.index || this.index.fetchedAt !== fetchedAt) {
      this.index = { fetchedAt, byId: new Map(this.current().courts.map((c) => [c.id, c])) };
    }
    return this.index.byId.get(id);
  }

  /**
   * Starts a background refresh when the cache is older than the TTL. Never
   * blocks the request and never throws: there is always data to serve.
   */
  refreshIfNeeded(): void {
    if (this.refreshing || Date.now() - this.current().fetchedAt < this.ttlMs) return;
    this.refreshing = true;
    this.refresh()
      .catch((e) => console.warn(`Court cache not refreshed: ${e instanceof Error ? e.message : e}`))
      .finally(() => {
        this.refreshing = false;
      });
  }

  /**
   * Fetches fresh courts and stores them. Also copies every court into the
   * `courts` table, so its foreign keys (memberships, check-ins, …) already
   * resolve; `insert or ignore` keeps an existing copy and skips anything a
   * CHECK constraint would refuse.
   */
  async refresh(): Promise<void> {
    const courts = await this.fetchCourts();
    if (courts.length === 0) throw new Error('the answer contains no courts');
    const now = Date.now();
    tx(this.db, () => {
      this.writeRow.run(JSON.stringify(courts), now);
      for (const c of courts) this.insertCourtRow.run(c.id, c.sport, c.name?.slice(0, 120) ?? null, c.lat, c.lon, now);
    });
  }
}
