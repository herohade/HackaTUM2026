// GET /courts: the cached court list. A fake stands in for Overpass (17–46 s
// per real query), so these tests check the caching, not the fetch.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, test } from 'node:test';

import { createApp } from '../src/app.ts';
import type { Court } from '../src/courts-cache.ts';
import { openDb, type Db } from '../src/db.ts';

const photosDir = mkdtempSync(join(tmpdir(), 'munich-sports-photos-'));

const courts: Court[] = [
  { id: 'table_tennis-node-1', sport: 'table_tennis', lat: 48.15, lon: 11.56, count: 2, countKnown: true, source: 'osm' },
  // A name longer than the courts table allows: the list still serves it in full.
  { id: 'table_tennis-node-2', sport: 'table_tennis', name: 'x'.repeat(200), lat: 48.16, lon: 11.57, count: 1, countKnown: true, source: 'osm' },
];

/** One fake Overpass per app instance: how often it was asked, and whether it answers. */
type Fake = { calls: number; fail: boolean };
const fakeFetch =
  (state: Fake): (() => Promise<Court[]>) =>
  async () => {
    state.calls += 1;
    if (state.fail) throw new Error('overpass is down');
    return courts;
  };

type Res = { status: number; body: { courts: Court[]; fetchedAt: number } };
async function get(base: string): Promise<Res> {
  const res = await fetch(base + '/courts');
  return { status: res.status, body: await res.json() };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Polls until cond holds (the refreshes run in the background). */
async function until(cond: () => boolean | Promise<boolean>, what: string) {
  for (let i = 0; i < 250 && !(await cond()); i++) await wait(20);
  assert.ok(await cond(), what);
}

describe('GET /courts', () => {
  // The daily cache: one refresh per TTL window, like production.
  const daily: Fake = { calls: 0, fail: false };
  // TTL 0: every request may start a refresh, to see what a failing one does.
  const always: Fake = { calls: 0, fail: false };
  let a = '';
  let b = '';
  let dbA: Db;
  let dbB: Db;
  let serverA: Server;
  let serverB: Server;

  before(async () => {
    dbA = openDb(':memory:');
    serverA = createApp(dbA, { anonymousAccounts: true, photosDir, courtsFetch: fakeFetch(daily) });
    await new Promise<void>((r) => serverA.listen(0, '127.0.0.1', r));
    a = `http://127.0.0.1:${(serverA.address() as AddressInfo).port}`;

    dbB = openDb(':memory:');
    serverB = createApp(dbB, { anonymousAccounts: true, photosDir, courtsFetch: fakeFetch(always), courtsTtlMs: 0 });
    await new Promise<void>((r) => serverB.listen(0, '127.0.0.1', r));
    b = `http://127.0.0.1:${(serverB.address() as AddressInfo).port}`;
  });
  after(() => {
    serverA.close();
    serverB.close();
    rmSync(photosDir, { recursive: true, force: true });
  });

  test('needs no token and answers from the bundled snapshot until the first refresh lands', async () => {
    const r = await get(a);
    assert.equal(r.status, 200);
    assert.ok(Array.isArray(r.body.courts));
    assert.equal(r.body.fetchedAt, 0);
    assert.ok(r.body.courts.length > 100); // the bundled Munich snapshot
  });

  test('refreshes in the background, then serves the fresh list', async () => {
    await until(() => daily.calls > 0, 'the first request started a refresh');
    await until(async () => (await get(a)).body.fetchedAt > 0, 'the refresh landed');
    const r = await get(a);
    assert.deepEqual(r.body.courts, courts);
    assert.ok(r.body.fetchedAt > 0);
  });

  test('a fresh cache is not refetched', async () => {
    assert.ok(daily.calls > 0);
    await get(a);
    await get(a);
    assert.equal(daily.calls, 1); // still inside the 24 h TTL
  });

  test('copies every court into the courts table, so its foreign keys resolve', async () => {
    await until(async () => (await get(a)).body.fetchedAt > 0, 'a refresh landed');
    const rows = dbA.prepare('select id, name from courts order by id').all() as { id: string; name: string | null }[];
    assert.deepEqual(
      rows.map((r) => r.id),
      ['table_tennis-node-1', 'table_tennis-node-2'],
    );
    assert.equal(rows[0].name, null);
    assert.equal(rows[1].name?.length, 120); // the table caps names at 120 characters
  });

  test('keeps serving the last good list while Overpass fails', async () => {
    await until(async () => (await get(b)).body.fetchedAt > 0, 'the first refresh landed');
    always.fail = true;
    const r = await get(b); // starts a refresh that will fail; the answer is still instant
    assert.deepEqual(r.body.courts, courts);
    await until(() => always.calls >= 2, 'the failing refresh ran');
    const after = await get(b);
    assert.deepEqual(after.body.courts, courts); // a failed refresh leaves the cache alone
    assert.ok(after.body.fetchedAt > 0);
  });

  test('recovers on the next refresh once Overpass answers again', async () => {
    const before = (await get(b)).body.fetchedAt;
    always.fail = false;
    await get(b); // starts a refresh that succeeds again
    await until(async () => (await get(b)).body.fetchedAt > before, 'a fresh refresh landed');
  });
});
