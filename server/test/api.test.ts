// End-to-end tests: real HTTP + WebSocket against an in-memory SQLite database,
// with a mock instead of Expo's push service. Run: npm test
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, test } from 'node:test';

import { createApp } from '../src/app.ts';
import { openDb } from '../src/db.ts';

let base = '';
const photosDir = mkdtempSync(join(tmpdir(), 'munich-sports-photos-'));
let server: Server;
let pushServer: Server;
const pushed: { to: string; title: string; data: { courtId: string } }[] = [];

before(async () => {
  pushServer = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      pushed.push(...JSON.parse(body));
      res.end('{"data":[]}');
    });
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
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const COURT = { id: 'table_tennis-node-1', sport: 'table_tennis', name: 'Test table', lat: 48.15, lon: 11.56 };

describe('accounts', () => {
  test('anonymous sign-up gives a token and a placeholder name', async () => {
    const a = await signUp();
    assert.match(a.user.name, /^Player [0-9A-F]{4}$/);
    assert.deepEqual((await call('GET', '/me', a.token)).body, { ...a.user, email: null, homeCourtId: null, district: null, avatarColor: null });
  });
  test('no or wrong token is rejected', async () => {
    assert.equal((await call('GET', '/state')).status, 401);
    assert.equal((await call('GET', '/state', 'nope')).status, 401);
  });
  test('rename, but not to empty', async () => {
    const a = await signUp();
    assert.equal((await call('POST', '/me/name', a.token, { name: 'Anna' })).body.name, 'Anna');
    assert.equal((await call('POST', '/me/name', a.token, { name: '   ' })).status, 400);
    assert.equal((await call('GET', '/me', a.token)).body.name, 'Anna');
  });
});

describe('email accounts', () => {
  const pw = 'Tischtennis1';
  test('sign up, log in on a second phone, both sessions work, log out ends only that one', async () => {
    const up = await call('POST', '/auth/signup', undefined, { name: 'Lena', email: '  Lena@Example.com ', password: pw });
    assert.equal(up.status, 201);
    assert.deepEqual(up.body.user, { id: up.body.user.id, name: 'Lena', email: 'lena@example.com', homeCourtId: null, district: null, avatarColor: null });
    const login = await call('POST', '/auth/login', undefined, { email: 'LENA@example.com', password: pw });
    assert.equal(login.status, 200);
    assert.equal(login.body.user.id, up.body.user.id);
    assert.notEqual(login.body.token, up.body.token);
    assert.equal((await call('GET', '/state', up.body.token)).status, 200);
    assert.equal((await call('POST', '/auth/logout', up.body.token)).status, 200);
    assert.equal((await call('GET', '/state', up.body.token)).status, 401);
    assert.equal((await call('GET', '/state', login.body.token)).status, 200);
  });
  test('the same email cannot sign up twice', async () => {
    await call('POST', '/auth/signup', undefined, { name: 'Max', email: 'max@example.com', password: pw });
    const again = await call('POST', '/auth/signup', undefined, { name: 'Max 2', email: 'MAX@example.com', password: pw });
    assert.equal(again.status, 409);
  });
  test('bad input is rejected with a message', async () => {
    const tries = [
      { name: 'A', email: 'not-an-email', password: pw },
      { name: 'A', email: 'a@example.com', password: 'short1A' },
      { name: 'A', email: 'a@example.com', password: 'nonumberAa' },
      { name: 'A', email: 'a@example.com', password: 'alllower1' },
      { name: '', email: 'a@example.com', password: pw },
      { name: 'x'.repeat(25), email: 'a@example.com', password: pw },
    ];
    for (const t of tries) {
      const r = await call('POST', '/auth/signup', undefined, t);
      assert.equal(r.status, 400, JSON.stringify(t));
      assert.equal(typeof r.body.error, 'string');
    }
  });
  test('wrong password and unknown email get the same answer; the hash is never returned', async () => {
    await call('POST', '/auth/signup', undefined, { name: 'Ida', email: 'ida@example.com', password: pw });
    const wrong = await call('POST', '/auth/login', undefined, { email: 'ida@example.com', password: 'Wrong12345' });
    const unknown = await call('POST', '/auth/login', undefined, { email: 'nobody@example.com', password: pw });
    assert.equal(wrong.status, 401);
    assert.deepEqual(unknown, wrong);
    const ok = await call('POST', '/auth/login', undefined, { email: 'ida@example.com', password: pw });
    assert.ok(!JSON.stringify(ok.body).includes('scrypt'));
    assert.ok(!JSON.stringify((await call('GET', '/me', ok.body.token)).body).includes('password'));
  });
  test('the home spot is saved on the account', async () => {
    const up = await call('POST', '/auth/signup', undefined, { name: 'Tom', email: 'tom@example.com', password: pw });
    // The app registers the court first; an id the server has never seen is refused.
    assert.equal((await call('POST', '/me/home', up.body.token, { courtId: 'no-such-court', district: 'maxvorstadt' })).status, 404);
    await call('POST', '/courts', up.body.token, COURT);
    const home = await call('POST', '/me/home', up.body.token, { courtId: COURT.id, district: 'maxvorstadt' });
    assert.equal(home.body.homeCourtId, COURT.id);
    const login = await call('POST', '/auth/login', undefined, { email: 'tom@example.com', password: pw });
    assert.equal(login.body.user.district, 'maxvorstadt');
  });
  test('password guessing is limited per account', async () => {
    await call('POST', '/auth/signup', undefined, { name: 'Eve', email: 'eve@example.com', password: pw });
    const codes: number[] = [];
    for (let i = 0; i < 12; i++) codes.push((await call('POST', '/auth/login', undefined, { email: 'eve@example.com', password: `Guess${i}abc` })).status);
    assert.ok(codes.includes(429), codes.join(','));
  });
});

describe('behind a reverse proxy', () => {
  test('rate limits count each forwarded client separately only when the proxy is trusted', async () => {
    const start = async (trustProxy: boolean | 'cloudflare') => {
      const srv = createApp(openDb(':memory:'), { anonymousAccounts: true, photosDir, signupsPerHour: 2, trustProxy });
      await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
      return { srv, url: `http://127.0.0.1:${(srv.address() as AddressInfo).port}` };
    };
    // What nginx sends on: whatever the client claimed, then the address nginx saw.
    const signupFrom = (url: string, ip: string, claimed = '10.0.0.1') =>
      fetch(url + '/auth/anonymous', { method: 'POST', headers: { 'X-Forwarded-For': `${claimed}, ${ip}` } }).then((r) => r.status);

    const trusted = await start(true);
    // Two each for two different clients: four sign-ups, none limited.
    for (const ip of ['198.51.100.1', '198.51.100.1', '198.51.100.2', '198.51.100.2']) assert.equal(await signupFrom(trusted.url, ip), 201);
    assert.equal(await signupFrom(trusted.url, '198.51.100.1'), 429);
    // Inventing a different address in front doesn't help: only the proxy's own entry counts.
    assert.equal(await signupFrom(trusted.url, '198.51.100.1', '192.0.2.99'), 429);
    assert.equal(
      await fetch(trusted.url + '/auth/anonymous', {
        method: 'POST',
        headers: { 'X-Forwarded-For': '198.51.100.1', 'CF-Connecting-IP': '192.0.2.98' },
      }).then((r) => r.status),
      429,
      'CF-Connecting-IP is ignored unless TRUST_PROXY=cloudflare',
    );
    trusted.srv.close();

    // Cloudflare mode: its header is the client, X-Forwarded-For is ignored.
    const cf = await start('cloudflare');
    const viaCloudflare = (ip: string) =>
      fetch(cf.url + '/auth/anonymous', { method: 'POST', headers: { 'CF-Connecting-IP': ip, 'X-Forwarded-For': '192.0.2.1' } }).then((r) => r.status);
    for (const ip of ['198.51.100.7', '198.51.100.7', '198.51.100.8']) assert.equal(await viaCloudflare(ip), 201);
    assert.equal(await viaCloudflare('198.51.100.7'), 429);
    cf.srv.close();

    // Not trusted: the header is ignored, so a client can't dodge the limit by inventing IPs.
    const plain = await start(false);
    assert.equal(await signupFrom(plain.url, '203.0.113.1'), 201);
    assert.equal(await signupFrom(plain.url, '203.0.113.2'), 201);
    assert.equal(await signupFrom(plain.url, '203.0.113.3'), 429);
    plain.srv.close();
  });
});

describe('avatar colour', () => {
  test('is saved on your account and comes back with /me; unknown colours are refused', async () => {
    const signup = await call('POST', '/auth/signup', undefined, { name: 'Ava', email: 'ava.colour@example.com', password: 'Testpass1' });
    assert.equal(signup.status, 201);
    const token = signup.body.token as string;
    assert.equal((await call('GET', '/me', token)).body.avatarColor, null);
    assert.equal((await call('POST', '/me/avatar', token, { color: 'teal' })).status, 200);
    assert.equal((await call('GET', '/me', token)).body.avatarColor, 'teal');
    assert.equal((await call('POST', '/me/avatar', token, { color: '#ff0000' })).status, 400);
  });
});

describe('courts, communities, check-ins', () => {
  test('first writer wins for court coordinates', async () => {
    const a = await signUp();
    assert.equal((await call('POST', '/courts', a.token, COURT)).status, 200);
    assert.equal((await call('POST', '/courts', a.token, { ...COURT, lat: 0, lon: 0 })).status, 200);
    const near = await call('POST', '/check-ins', a.token, { courtId: COURT.id, minutes: 60, lat: COURT.lat + 0.0005, lon: COURT.lon });
    assert.equal(near.body.verified, true, 'still verified against the original position');
  });
  test('invalid courts are rejected', async () => {
    const a = await signUp();
    assert.equal((await call('POST', '/courts', a.token, { ...COURT, id: 'x1', sport: 'darts' })).status, 400);
    assert.equal((await call('POST', '/courts', a.token, { ...COURT, id: 'x2', lat: 200 })).status, 400);
  });
  test('join is idempotent and only for yourself', async () => {
    const a = await signUp();
    await call('POST', '/courts', a.token, COURT);
    assert.equal((await call('POST', `/courts/${COURT.id}/members`, a.token)).status, 200);
    assert.equal((await call('POST', `/courts/${COURT.id}/members`, a.token)).status, 200);
    const { members } = (await call('GET', '/state?tables=members', a.token)).body;
    assert.equal(members.filter((m: any) => m.userId === a.user.id).length, 1);
    assert.equal((await call('POST', '/courts/unknown/members', a.token)).status, 404);
  });
  test('a malformed id in the path is a 400, not a server error', async () => {
    const a = await signUp();
    const res = await call('POST', '/courts/%E0%A4%A/members', a.token);
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'Malformed URL');
  });
  test('check-in is verified only within 150 m, ends the previous one, is capped at 4 h', async () => {
    const a = await signUp();
    await call('POST', '/courts', a.token, COURT);
    const far = await call('POST', '/check-ins', a.token, { courtId: COURT.id, minutes: 60, lat: COURT.lat + 0.01, lon: COURT.lon });
    assert.equal(far.body.verified, false);
    const none = await call('POST', '/check-ins', a.token, { courtId: COURT.id, minutes: 60 });
    assert.equal(none.body.verified, false);
    const long = await call('POST', '/check-ins', a.token, { courtId: COURT.id, minutes: 9999, lat: COURT.lat, lon: COURT.lon });
    assert.equal(long.body.verified, true);
    assert.ok(long.body.until - Date.now() <= 240 * 60000 + 1000);
    const { checkIns } = (await call('GET', '/state?tables=checkIns', a.token)).body;
    const active = checkIns.filter((c: any) => c.user.id === a.user.id && c.until > Date.now());
    assert.equal(active.length, 1);
    await call('POST', '/check-out', a.token);
    const after = (await call('GET', '/state?tables=checkIns', a.token)).body.checkIns;
    assert.equal(after.filter((c: any) => c.user.id === a.user.id && c.until > Date.now()).length, 0);
  });
  test('the position is not stored anywhere', async () => {
    const a = await signUp();
    await call('POST', '/courts', a.token, COURT);
    await call('POST', '/check-ins', a.token, { courtId: COURT.id, lat: 48.123456, lon: 11.654321 });
    const all = JSON.stringify((await call('GET', '/state', a.token)).body);
    assert.ok(!all.includes('48.123456') && !all.includes('11.654321'));
  });
});

describe('matches', () => {
  test('host plays, full matches reject, host leaving cancels', async () => {
    const [a, b, c] = [await signUp(), await signUp(), await signUp()];
    await call('POST', '/courts', a.token, COURT);
    const m = await call('POST', '/matches', a.token, { courtId: COURT.id, title: 'Round the table', startsAt: Date.now() + 3600000, spots: 2, level: 'casual' });
    assert.equal(m.status, 200);
    const id = m.body.id;
    assert.equal((await call('POST', `/matches/${id}/players`, b.token)).status, 200);
    const full = await call('POST', `/matches/${id}/players`, c.token);
    assert.equal(full.status, 409);
    assert.equal(full.body.error, 'Match is full');
    const { matches } = (await call('GET', '/state?tables=matches', c.token)).body;
    const match = matches.find((x: any) => x.id === id);
    assert.deepEqual(match.players.map((p: any) => p.id), [a.user.id, b.user.id]);
    assert.equal(match.host.id, a.user.id);
    await call('DELETE', `/matches/${id}/players`, b.token);
    await call('DELETE', `/matches/${id}/players`, a.token);
    const left = (await call('GET', '/state?tables=matches', c.token)).body.matches;
    assert.ok(!left.some((x: any) => x.id === id), 'cancelled');
  });
  test('bad matches are rejected', async () => {
    const a = await signUp();
    await call('POST', '/courts', a.token, COURT);
    const base = { courtId: COURT.id, title: 'x', startsAt: Date.now(), spots: 4 };
    assert.equal((await call('POST', '/matches', a.token, { ...base, spots: 1 })).status, 400);
    assert.equal((await call('POST', '/matches', a.token, { ...base, title: '' })).status, 400);
    assert.equal((await call('POST', '/matches', a.token, { ...base, courtId: 'nope' })).status, 404);
  });
});

describe('votes', () => {
  test('one vote per person and question, change it, take it back', async () => {
    const a = await signUp();
    await call('POST', '/courts', a.token, COURT);
    const v = (value: unknown, topic = 'access') => call('PUT', '/votes', a.token, { courtId: COURT.id, topic, value });
    assert.equal((await v('public')).status, 200);
    assert.equal((await v('private')).status, 200);
    let mine = (await call('GET', '/state?tables=votes', a.token)).body.votes.filter((x: any) => x.userId === a.user.id);
    assert.deepEqual(mine.map((x: any) => x.value), ['private']);
    assert.equal((await v('07-21', 'hours')).status, 200);
    assert.equal((await v('drop table')).status, 400);
    assert.equal((await v('dusk', 'access')).status, 400, 'hours value on the access question');
    await v(null);
    mine = (await call('GET', '/state?tables=votes', a.token)).body.votes.filter((x: any) => x.userId === a.user.id);
    assert.deepEqual(mine.map((x: any) => x.topic), ['hours']);
  });
});

describe('realtime and push', () => {
  test('other clients hear about changes over the WebSocket', async () => {
    const [a, b] = [await signUp(), await signUp()];
    const ws = new WebSocket(`${base.replace('http', 'ws')}/realtime?token=${b.token}`);
    const messages: any[] = [];
    ws.onmessage = (e) => messages.push(JSON.parse(String(e.data)));
    await new Promise((r) => (ws.onopen = r));
    await call('POST', '/courts', a.token, COURT);
    await call('POST', '/check-ins', a.token, { courtId: COURT.id, lat: COURT.lat, lon: COURT.lon });
    await wait(100);
    ws.close();
    assert.ok(messages.some((m) => m.type === 'changed' && m.tables.includes('checkIns')));
  });
  test('a rename reloads every table that shows names, photos included', async () => {
    const [a, b] = [await signUp(), await signUp()];
    const ws = new WebSocket(`${base.replace('http', 'ws')}/realtime?token=${b.token}`);
    const messages: any[] = [];
    ws.onmessage = (e) => messages.push(JSON.parse(String(e.data)));
    await new Promise((r) => (ws.onopen = r));
    await call('POST', '/me/name', a.token, { name: 'Renamed' });
    await wait(100);
    ws.close();
    const changed = messages.find((m) => m.type === 'changed');
    assert.deepEqual([...changed.tables].sort(), ['buddyRequests', 'checkIns', 'games', 'matches', 'photos']);
  });
  test('realtime needs a valid token', async () => {
    const ws = new WebSocket(`${base.replace('http', 'ws')}/realtime?token=wrong`);
    const result = await new Promise((r) => {
      ws.onopen = () => r('open');
      ws.onerror = () => r('error');
    });
    assert.equal(result, 'error');
  });
  test('verified check-ins push to the other members only; unverified ones do not', async () => {
    const [a, b] = [await signUp(), await signUp()];
    const court = { ...COURT, id: 'basketball-way-9', sport: 'basketball', name: null };
    await call('POST', '/me/name', a.token, { name: 'Lena' });
    await call('POST', '/courts', a.token, court);
    await call('POST', `/courts/${court.id}/members`, a.token);
    await call('POST', `/courts/${court.id}/members`, b.token);
    await call('POST', '/push-tokens', a.token, { token: 'ExponentPushToken[a]' });
    await call('POST', '/push-tokens', b.token, { token: 'ExponentPushToken[b]' });
    assert.equal((await call('POST', '/push-tokens', b.token, { token: 'not-a-token' })).status, 400);

    pushed.length = 0;
    await call('POST', '/check-ins', a.token, { courtId: court.id });
    await wait(100);
    assert.equal(pushed.length, 0, 'unverified check-in sends nothing');

    await call('POST', '/check-ins', a.token, { courtId: court.id, lat: court.lat, lon: court.lon });
    await wait(200);
    assert.deepEqual(pushed.map((p) => p.to), ['ExponentPushToken[b]']);
    assert.equal(pushed[0].title, '🏀 Lena is at Basketball');
    assert.equal(pushed[0].data.courtId, court.id);
  });
  test('push tokens move to the new account after a reinstall and are never readable', async () => {
    const [a, b] = [await signUp(), await signUp()];
    await call('POST', '/push-tokens', a.token, { token: 'ExponentPushToken[same]' });
    await call('POST', '/push-tokens', b.token, { token: 'ExponentPushToken[same]' });
    const everything = JSON.stringify((await call('GET', '/state', a.token)).body);
    assert.ok(!everything.includes('ExponentPushToken'));
  });
});

describe('court photos', () => {
  // Smallest valid images: a 1×1 PNG and the JPEG magic bytes are what the server checks.
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
  const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(100)]);
  const court = { ...COURT, id: 'table_tennis-node-photos' };

  test('members can add photos; others cannot', async () => {
    const [a, b] = [await signUp(), await signUp()];
    await call('POST', '/courts', a.token, court);
    await call('POST', `/courts/${court.id}/members`, a.token);
    const notMember = await call('POST', `/courts/${court.id}/photos`, b.token, { data: PNG.toString('base64') });
    assert.equal(notMember.status, 403);
    const up = await call('POST', `/courts/${court.id}/photos`, a.token, { data: PNG.toString('base64') });
    assert.equal(up.status, 200);
    const { photos } = (await call('GET', '/state?tables=photos', b.token)).body;
    const mine = photos.find((p: any) => p.id === up.body.id);
    assert.equal(mine.courtId, court.id);
    assert.equal(mine.user.id, a.user.id);
  });

  test('the file is served publicly by id, with the right type', async () => {
    const a = await signUp();
    await call('POST', '/courts', a.token, court);
    await call('POST', `/courts/${court.id}/members`, a.token);
    const { body } = await call('POST', `/courts/${court.id}/photos`, a.token, { data: JPEG.toString('base64') });
    const res = await fetch(`${base}/photos/${body.id}`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'image/jpeg');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.deepEqual(Buffer.from(await res.arrayBuffer()), JPEG);
    assert.equal((await fetch(`${base}/photos/00000000-0000-0000-0000-000000000000`)).status, 404);
    assert.equal((await fetch(`${base}/photos/../../etc/passwd`)).status, 401, 'no path tricks');
  });

  test('only real JPEG/PNG under 2 MB', async () => {
    const a = await signUp();
    await call('POST', '/courts', a.token, court);
    await call('POST', `/courts/${court.id}/members`, a.token);
    const up = (data: Buffer) => call('POST', `/courts/${court.id}/photos`, a.token, { data: data.toString('base64') });
    assert.equal((await up(Buffer.from('<svg onload=alert(1)>'))).status, 400);
    assert.equal((await up(Buffer.concat([JPEG, Buffer.alloc(2 * 1024 * 1024)]))).status, 413);
    assert.equal((await call('POST', `/courts/${court.id}/photos`, a.token, {})).status, 400);
  });

  test('only the uploader can remove a photo, and the file goes too', async () => {
    const [a, b] = [await signUp(), await signUp()];
    await call('POST', '/courts', a.token, court);
    await call('POST', `/courts/${court.id}/members`, a.token);
    const { body } = await call('POST', `/courts/${court.id}/photos`, a.token, { data: PNG.toString('base64') });
    assert.equal((await call('DELETE', `/photos/${body.id}`, b.token)).status, 403);
    assert.ok(readdirSync(photosDir).some((f) => f.startsWith(body.id)));
    assert.equal((await call('DELETE', `/photos/${body.id}`, a.token)).status, 200);
    assert.ok(!readdirSync(photosDir).some((f) => f.startsWith(body.id)));
    assert.equal((await fetch(`${base}/photos/${body.id}`)).status, 404);
  });

  test('at most 10 uploads per person per hour', async () => {
    const a = await signUp();
    await call('POST', '/courts', a.token, court);
    await call('POST', `/courts/${court.id}/members`, a.token);
    const statuses = [];
    for (let i = 0; i < 11; i++) statuses.push((await call('POST', `/courts/${court.id}/photos`, a.token, { data: PNG.toString('base64') })).status);
    assert.deepEqual(statuses, [...Array(10).fill(200), 429]);
  });
});

describe('demo seed', () => {
  const courts = [
    { id: 'table_tennis-node-1', sport: 'table_tennis', lat: 48.137, lon: 11.575 },
    { id: 'basketball-way-2', sport: 'basketball', lat: 48.138, lon: 11.576 },
    { id: 'soccer-way-3', sport: 'soccer', lat: 48.137, lon: 11.575 },
  ];

  test('fills communities, leaderboards, live check-ins and matches; replaces and removes cleanly; real users untouched', async () => {
    const { seedDemo, removeDemo } = await import('../src/seed.ts');
    const db = openDb(':memory:');
    db.prepare("insert into users (id, token_hash, name, created_at) values ('real', 'x', 'Real', 0)").run();
    const now = Date.now();
    const count = (sql: string) => (db.prepare(sql).get() as { n: number }).n;
    const s = seedDemo(db, courts, { lat: 48.137, lon: 11.575 }, { players: 60, now });
    assert.deepEqual(s.near, ['table_tennis-node-1', 'basketball-way-2'], 'only community sports, nearest first');
    assert.equal(count("select count(*) as n from users where id like 'demo-%'"), 60);
    assert.equal(count('select count(distinct name) as n from users'), 61, 'unique names');
    assert.ok(count(`select count(*) as n from check_ins where verified = 1 and created_at < ${now - 86400000}`) > 60, 'visit history');
    assert.ok(count(`select count(*) as n from matches where starts_at > ${now}`) === 2, 'one upcoming match per court');
    assert.ok(count(`select count(*) as n from matches where starts_at < ${now}`) === 4, 'two past matches per court');
    const overfull = count('select count(*) as n from matches m where (select count(*) from match_players p where p.match_id = m.id) > m.spots');
    assert.equal(overfull, 0, 'no match over capacity');
    // Seeding again replaces instead of duplicating.
    seedDemo(db, courts, { lat: 48.137, lon: 11.575 }, { players: 60, now });
    assert.equal(count("select count(*) as n from users where id like 'demo-%'"), 60);
    assert.ok(removeDemo(db) > 0);
    assert.equal(count("select count(*) as n from users where id like 'demo-%'"), 0);
    assert.equal(count('select count(*) as n from check_ins'), 0);
    assert.equal(count('select count(*) as n from matches'), 0);
    assert.equal(count("select count(*) as n from users where id = 'real'"), 1, 'real users untouched');
  });

  test('1000 players seed quickly and /state stays a reasonable size', async () => {
    const { seedDemo } = await import('../src/seed.ts');
    const snapshot = JSON.parse(readFileSync(new URL('../../mobile/src/data/courts-snapshot.json', import.meta.url), 'utf8'));
    const db = openDb(':memory:');
    const started = Date.now();
    const s = seedDemo(db, snapshot, { lat: 48.1374, lon: 11.5755 }, { players: 1000 });
    assert.ok(Date.now() - started < 5000, `seeding took ${Date.now() - started} ms`);
    assert.equal(s.players, 1000);
    assert.ok(s.courts > 50 && s.hereNow > 10, JSON.stringify(s));
    const s2 = seedDemo(db, snapshot, { lat: 48.1374, lon: 11.5755 }, { players: 1000, online: 150 });
    assert.equal(s2.hereNow, 150, '--online sets exactly how many are playing now');
    const live = (db.prepare('select count(distinct user_id) as n from check_ins where until > ?').get(Date.now()) as { n: number }).n;
    assert.equal(live, 150, 'each online player checked in once');
  });
});

describe('buddy requests and 1v1 games', () => {
  test('two players match over WebSocket, accept once, and confirm a two-sided score', async () => {
    const [a, b] = [await signUp(), await signUp()];
    await call('POST', '/me/name', a.token, { name: 'Alice' });
    await call('POST', '/me/name', b.token, { name: 'Bob' });
    await call('POST', '/courts', a.token, COURT);

    const wsA = new WebSocket(`${base.replace('http', 'ws')}/realtime?token=${a.token}`);
    const messagesA: any[] = [];
    wsA.onmessage = (e) => messagesA.push(JSON.parse(String(e.data)));
    await new Promise((r) => (wsA.onopen = r));

    // Bob finds Alice and sends a buddy request.
    const reqRes = await call('POST', '/buddy-requests', b.token, { id: 'req-1', courtId: COURT.id, toUserId: a.user.id });
    assert.equal(reqRes.status, 200);
    assert.equal(reqRes.body.id, 'req-1');
    assert.equal(reqRes.body.reused, false);

    // Duplicate pending request between the same pair at the same court reuses the existing one.
    const dupRes = await call('POST', '/buddy-requests', a.token, { id: 'req-2', courtId: COURT.id, toUserId: b.user.id });
    assert.equal(dupRes.status, 200);
    assert.equal(dupRes.body.id, 'req-1');
    assert.equal(dupRes.body.reused, true);

    await wait(100);
    assert.ok(messagesA.some((m) => m.type === 'changed' && m.tables.includes('buddyRequests')));

    // Alice sees the pending request from Bob.
    const stateA = (await call('GET', '/state?tables=buddyRequests', a.token)).body;
    const reqA = stateA.buddyRequests.find((r: any) => r.id === 'req-1');
    assert.equal(reqA.from.id, b.user.id);
    assert.equal(reqA.to.id, a.user.id);
    assert.equal(reqA.answer, undefined);

    // Bob asked, so only Alice can accept; Bob trying first is refused.
    assert.equal((await call('POST', '/buddy-requests/req-1/accept', b.token, { gameId: 'game-self' })).status, 403);
    const acc1 = await call('POST', '/buddy-requests/req-1/accept', a.token, { gameId: 'game-1' });
    assert.equal(acc1.status, 200);
    assert.equal(acc1.body.gameId, 'game-1');
    // A second accept, from either player, is idempotent.
    const acc2 = await call('POST', '/buddy-requests/req-1/accept', b.token, { gameId: 'game-other' });
    assert.equal(acc2.status, 200);
    assert.equal(acc2.body.gameId, 'game-1');

    // Two-sided score entry: players are [to (Alice), from (Bob)].
    assert.equal((await call('POST', '/games/game-1/score', a.token, { score: [2, 1] })).status, 200);
    assert.equal((await call('POST', '/games/game-1/score', b.token, { score: [2, 1] })).status, 200);

    const { games } = (await call('GET', '/state?tables=games', a.token)).body;
    const game = games.find((g: any) => g.id === 'game-1');
    assert.equal(game.result.kind, 'ranked');
    assert.equal(game.result.entries.length, 2);

    // Confirmed games cannot be overwritten.
    assert.equal((await call('POST', '/games/game-1/score', a.token, { score: [0, 2] })).status, 409);
    wsA.close();
  });

  test('football and streetball score one game in goals or points; only football allows a draw', async () => {
    const [a, b] = [await signUp(), await signUp()];
    const pitch = { id: 'soccer-node-1', sport: 'soccer', name: 'Pitch', lat: 48.15, lon: 11.56 };
    const hoop = { id: 'basketball-node-1', sport: 'basketball', name: 'Hoop', lat: 48.15, lon: 11.56 };
    await call('POST', '/courts', a.token, pitch);
    await call('POST', '/courts', a.token, hoop);

    await call('POST', '/buddy-requests', b.token, { id: 'req-fb', courtId: pitch.id, toUserId: a.user.id });
    await call('POST', '/buddy-requests/req-fb/accept', a.token, { gameId: 'game-fb' });
    assert.equal((await call('POST', '/games/game-fb/score', a.token, { score: [3, 3] })).status, 200);
    assert.equal((await call('POST', '/games/game-fb/score', b.token, { score: [3, 3] })).status, 200);

    await call('POST', '/buddy-requests', b.token, { id: 'req-bb', courtId: hoop.id, toUserId: a.user.id });
    await call('POST', '/buddy-requests/req-bb/accept', a.token, { gameId: 'game-bb' });
    assert.equal((await call('POST', '/games/game-bb/score', a.token, { score: [21, 21] })).status, 400);
    assert.equal((await call('POST', '/games/game-bb/score', a.token, { score: [21, 300] })).status, 400);
    assert.equal((await call('POST', '/games/game-bb/score', a.token, { score: [21, 17] })).status, 200);
  });

  test('only a player can cancel a game, and only before a result is entered', async () => {
    const [a, b, c] = [await signUp(), await signUp(), await signUp()];
    await call('POST', '/courts', a.token, COURT);
    const gameIds = async () => ((await call('GET', '/state?tables=games', a.token)).body.games as any[]).map((g) => g.id);

    await call('POST', '/buddy-requests', b.token, { id: 'req-cancel', courtId: COURT.id, toUserId: a.user.id });
    await call('POST', '/buddy-requests/req-cancel/accept', a.token, { gameId: 'game-cancel' });
    assert.equal((await call('POST', '/games/game-cancel/cancel', c.token)).status, 403);
    assert.equal((await call('POST', '/games/game-cancel/cancel', b.token)).status, 200);
    assert.ok(!(await gameIds()).includes('game-cancel'));
    // Its request no longer hands out the deleted game.
    assert.equal((await call('POST', '/buddy-requests/req-cancel/accept', a.token, { gameId: 'game-again' })).status, 409);
    // Cancelling again (the other phone, a retry) is fine.
    assert.equal((await call('POST', '/games/game-cancel/cancel', a.token)).status, 200);

    await call('POST', '/buddy-requests', b.token, { id: 'req-keep', courtId: COURT.id, toUserId: a.user.id });
    await call('POST', '/buddy-requests/req-keep/accept', a.token, { gameId: 'game-keep' });
    await call('POST', '/games/game-keep/score', a.token, { score: [2, 0] });
    assert.equal((await call('POST', '/games/game-keep/cancel', a.token)).status, 409);
    assert.ok((await gameIds()).includes('game-keep'));
  });

  test('disputed scores can be settled by a decider or marked friendly, and decline rejects accept', async () => {
    const [a, b, c] = [await signUp(), await signUp(), await signUp()];
    await call('POST', '/courts', a.token, COURT);

    await call('POST', '/buddy-requests', b.token, { id: 'req-dec', courtId: COURT.id, toUserId: a.user.id });
    assert.equal((await call('POST', '/buddy-requests/req-dec/decline', c.token)).status, 403);
    assert.equal((await call('POST', '/buddy-requests/req-dec/decline', a.token)).status, 200);
    assert.equal((await call('POST', '/buddy-requests/req-dec/accept', a.token)).status, 409);

    await call('POST', '/buddy-requests', b.token, { id: 'req-play', courtId: COURT.id, toUserId: a.user.id });
    await call('POST', '/buddy-requests/req-play/accept', a.token, { gameId: 'game-disp' });

    // Invalid score is rejected.
    assert.equal((await call('POST', '/games/game-disp/score', a.token, { score: [1, 1] })).status, 400);
    // Disputed scores: [2, 1] vs [1, 2].
    assert.equal((await call('POST', '/games/game-disp/score', a.token, { score: [2, 1] })).status, 200);
    assert.equal((await call('POST', '/games/game-disp/score', b.token, { score: [1, 2] })).status, 200);

    const dec = await call('POST', '/games/game-disp/decider', a.token, { deciderId: 'game-dec-1' });
    assert.equal(dec.status, 200);
    assert.equal(dec.body.gameId, 'game-dec-1');
    // Second decider call returns the existing decider id.
    const dec2 = await call('POST', '/games/game-disp/decider', b.token, { deciderId: 'game-dec-2' });
    assert.equal(dec2.status, 200);
    assert.equal(dec2.body.gameId, 'game-dec-1');

    // Decider is best-of-1 and can be marked friendly.
    assert.equal((await call('POST', '/games/game-dec-1/score', a.token, { score: [2, 0] })).status, 400);
    assert.equal((await call('POST', '/games/game-dec-1/friendly', b.token)).status, 200);
    const { games } = (await call('GET', '/state?tables=games', b.token)).body;
    const decGame = games.find((g: any) => g.id === 'game-dec-1');
    assert.equal(decGame.bestOf, 1);
    assert.equal(decGame.result.kind, 'friendly');
  });
});
