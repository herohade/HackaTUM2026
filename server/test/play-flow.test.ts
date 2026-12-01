// The play flow when a phone goes away mid-game (design "13 Game on"): the
// game, the other player's score and a cancel must all be readable from
// /state after logging back in, because the app rebuilds Game on and Result
// from that alone. Also the request answer rules the Buddy found screen
// relies on. Real HTTP against an in-memory SQLite database. Run: npm test
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, mock, test } from 'node:test';

import { createApp } from '../src/app.ts';
import { openDb } from '../src/db.ts';

let base = '';
const photosDir = mkdtempSync(join(tmpdir(), 'munich-sports-play-photos-'));
let server: Server;
let pushServer: Server;

// Same setup as api.test.ts: a local stand-in for Expo's push service, so nothing leaves the machine.
before(async () => {
  pushServer = createServer((req, res) => {
    req.resume();
    req.on('end', () => res.end('{"data":[]}'));
  });
  await new Promise<void>((r) => pushServer.listen(0, '127.0.0.1', r));
  const pushUrl = `http://127.0.0.1:${(pushServer.address() as AddressInfo).port}/send`;

  server = createApp(openDb(':memory:'), { anonymousAccounts: true, pushUrl, photosDir, signupsPerHour: 1000 });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => {
  server.close();
  pushServer.close();
  rmSync(photosDir, { recursive: true, force: true });
});

type Res = { status: number; body: any };
async function call(method: string, path: string, token?: string, body?: unknown): Promise<Res> {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: res.status === 204 ? null : await res.json() };
}
async function signUp() {
  const r = await call('POST', '/auth/anonymous');
  assert.equal(r.status, 201);
  return r.body as { token: string; user: { id: string; name: string } };
}

const COURT = { id: 'table_tennis-node-play', sport: 'table_tennis', name: 'Play test table', lat: 48.15, lon: 11.56 };
/** A test-only password that satisfies the server's rules; the account lives in an in-memory database. */
const TEST_PASSWORD = 'Testpass1';

/** An email account, so it can log in again later like a phone after a restart. */
async function signUpWithEmail(name: string, email: string) {
  const r = await call('POST', '/auth/signup', undefined, { name, email, password: TEST_PASSWORD });
  assert.equal(r.status, 201);
  return r.body as { token: string; user: { id: string; name: string } };
}

/** The phone went off: its session ends, and on restart it logs in again with a new token. */
async function comeBack(email: string, oldToken: string): Promise<string> {
  assert.equal((await call('POST', '/auth/logout', oldToken)).status, 200);
  const r = await call('POST', '/auth/login', undefined, { email, password: TEST_PASSWORD });
  assert.equal(r.status, 200);
  assert.notEqual(r.body.token, oldToken);
  return r.body.token as string;
}

async function gameIn(token: string, gameId: string) {
  const { games } = (await call('GET', '/state?tables=games', token)).body as { games: any[] };
  return games.find((g) => g.id === gameId);
}

/** B asks A for a game and A accepts: the game exists from this moment. */
async function startGame(a: { token: string; user: { id: string } }, b: { token: string }, requestId: string, gameId: string) {
  assert.equal((await call('POST', '/buddy-requests', b.token, { id: requestId, courtId: COURT.id, toUserId: a.user.id })).status, 200);
  const accepted = await call('POST', `/buddy-requests/${requestId}/accept`, a.token, { gameId });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.body.gameId, gameId);
  return accepted.body.answerAt as number;
}

describe('play flow: a phone that goes away mid-game', () => {
  test('after logging back in, the open game is there with its accept time, then the score the other player entered meanwhile', async () => {
    const a = await signUpWithEmail('Ada', 'ada.play@example.test');
    const b = await signUp();
    await call('POST', '/courts', a.token, COURT);
    const acceptedAt = await startGame(a, b, 'req-away', 'game-away');

    const tokenA = await comeBack('ada.play@example.test', a.token);
    const open = await gameIn(tokenA, 'game-away');
    assert.ok(open, 'the running game survives the restart');
    assert.deepEqual(open.result, { kind: 'open' });
    // Game on's clock counts from here, so it must be the accept time, not the time of the reload.
    assert.equal(open.createdAt, acceptedAt);
    assert.deepEqual(
      open.players.map((p: { id: string }) => p.id),
      [a.user.id, b.user.id],
    );

    assert.equal((await call('POST', '/games/game-away/score', b.token, { score: [1, 2] })).status, 200);
    const scored = await gameIn(tokenA, 'game-away');
    assert.equal(scored.result.kind, 'ranked');
    assert.equal(scored.result.entries.length, 1, 'only the other player answered, so Result asks A to confirm');
    assert.equal(scored.result.entries[0].by, b.user.id);
    assert.deepEqual(scored.result.entries[0].score, [1, 2]);
  });

  test('a game the other player cancelled while the phone was away is gone from its state', async () => {
    const a = await signUpWithEmail('Bea', 'bea.play@example.test');
    const b = await signUp();
    await call('POST', '/courts', a.token, COURT);
    await startGame(a, b, 'req-gone', 'game-gone');
    assert.ok(await gameIn(a.token, 'game-gone'));

    assert.equal((await call('POST', '/games/game-gone/cancel', b.token)).status, 200);
    const tokenA = await comeBack('bea.play@example.test', a.token);
    assert.equal(await gameIn(tokenA, 'game-gone'), undefined);
  });
});

describe('play flow: answering a buddy request', () => {
  test('accepting after the 20 s window is refused as expired', async () => {
    const [a, b] = [await signUp(), await signUp()];
    await call('POST', '/courts', a.token, COURT);
    assert.equal((await call('POST', '/buddy-requests', b.token, { id: 'req-late', courtId: COURT.id, toUserId: a.user.id })).status, 200);

    // Only Date is faked: the server reads the time from Date.now(), while sockets keep their real timers.
    mock.timers.enable({ apis: ['Date'], now: Date.now() });
    try {
      mock.timers.tick(21_000);
      const late = await call('POST', '/buddy-requests/req-late/accept', a.token, { gameId: 'game-late' });
      assert.equal(late.status, 409);
      assert.deepEqual(late.body, { error: 'expired' });
      assert.equal(await gameIn(a.token, 'game-late'), undefined, 'no game is created');
    } finally {
      mock.timers.reset();
    }
  });

  test('someone outside the request can neither accept nor decline it', async () => {
    const [a, b, c] = [await signUp(), await signUp(), await signUp()];
    await call('POST', '/courts', a.token, COURT);
    assert.equal((await call('POST', '/buddy-requests', b.token, { id: 'req-third', courtId: COURT.id, toUserId: a.user.id })).status, 200);

    const accept = await call('POST', '/buddy-requests/req-third/accept', c.token, { gameId: 'game-third' });
    assert.equal(accept.status, 403);
    assert.equal((await call('POST', '/buddy-requests/req-third/decline', c.token)).status, 403);

    // The request is untouched: A can still accept it.
    const { buddyRequests } = (await call('GET', '/state?tables=buddyRequests', a.token)).body as { buddyRequests: any[] };
    assert.equal(buddyRequests.find((r) => r.id === 'req-third').answer, undefined);
    assert.equal((await call('POST', '/buddy-requests/req-third/accept', a.token, { gameId: 'game-third' })).status, 200);
  });
});
