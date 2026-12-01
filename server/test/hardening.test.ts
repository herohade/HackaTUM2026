// Abuse cases: things a hostile client can send. Run: npm test
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { connect, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Server } from 'node:http';
import { after, before, describe, test } from 'node:test';
import { WebSocket } from 'ws';

import { createApp } from '../src/app.ts';
import { openDb } from '../src/db.ts';

let base = '';
let port = 0;
const photosDir = mkdtempSync(join(tmpdir(), 'munich-sports-hardening-'));
let server: Server;

before(async () => {
  server = createApp(openDb(':memory:'), { anonymousAccounts: true, photosDir, signupsPerHour: 1000 });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  port = (server.address() as AddressInfo).port;
  base = `http://127.0.0.1:${port}`;
});
after(() => {
  server.close();
  rmSync(photosDir, { recursive: true, force: true });
});

type Res = { status: number; body: any };
async function call(method: string, path: string, token?: string, body?: unknown, headers: Record<string, string> = {}): Promise<Res> {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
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
const COURT = { id: 'table_tennis-node-77', sport: 'table_tennis', name: 'Hardening table', lat: 48.15, lon: 11.56 };

/** Sends raw bytes and returns what came back before the server closed the connection. */
function raw(request: string): Promise<string> {
  return new Promise((resolve, reject) => {
    let got = '';
    const socket = connect(port, '127.0.0.1', () => socket.write(request));
    socket.on('data', (d) => (got += d));
    socket.on('close', () => resolve(got));
    socket.on('error', reject);
    setTimeout(() => socket.destroy(), 1000);
  });
}

describe('realtime socket', () => {
  test('an upgrade request with an unparseable path is refused, and the server stays up', async () => {
    for (const path of ['//', '///', '//x:999999/realtime']) {
      const answer = await raw(
        `GET ${path} HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n`,
      );
      assert.match(answer, /^HTTP\/1\.1 401/);
    }
    assert.equal((await call('GET', '/health')).status, 200);
  });

  test('an oversized frame closes that socket only', async () => {
    const { token } = await signUp();
    const ws = new WebSocket(`ws://127.0.0.1:${port}/realtime?token=${token}`);
    await new Promise((r) => ws.once('open', r));
    const closed = new Promise((r) => ws.once('close', r));
    ws.send('x'.repeat(64 * 1024));
    await closed;
    assert.equal((await call('GET', '/health')).status, 200);
  });

  test('one account cannot hold more than five sockets', async () => {
    const { token } = await signUp();
    const open: WebSocket[] = [];
    for (let i = 0; i < 5; i++) {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/realtime?token=${token}`);
      await new Promise((r) => ws.once('open', r));
      open.push(ws);
    }
    const sixth = new WebSocket(`ws://127.0.0.1:${port}/realtime?token=${token}`);
    const status = await new Promise<number>((r) => {
      sixth.once('unexpected-response', (_req, res) => r(res.statusCode ?? 0));
      sixth.once('error', () => r(0));
    });
    sixth.terminate();
    open.forEach((ws) => ws.terminate());
    assert.equal(status, 429);
    await wait(50);
  });
});

describe('courts', () => {
  test('a court from the map data keeps its real place, whatever a client registers', async () => {
    const snapshot = JSON.parse(readFileSync(new URL('../../mobile/src/data/courts-snapshot.json', import.meta.url), 'utf8'));
    const real = snapshot[0] as { id: string; sport: string; lat: number; lon: number };
    const squatter = await signUp();
    // Registered far away from where it is.
    await call('POST', '/courts', squatter.token, { id: real.id, sport: real.sport, lat: 10, lon: 10 });
    const fromHome = await call('POST', '/check-ins', squatter.token, { courtId: real.id, lat: 10, lon: 10 });
    assert.equal(fromHome.body.verified, false);
    const visitor = await signUp();
    const there = await call('POST', '/check-ins', visitor.token, { courtId: real.id, lat: real.lat, lon: real.lon });
    assert.equal(there.body.verified, true);
  });

  test('/state reads each table once, however often it is named', async () => {
    const { token } = await signUp();
    const r = await call('GET', `/state?tables=${Array(500).fill('members').join(',')}`, token);
    assert.equal(r.status, 200);
    assert.deepEqual(Object.keys(r.body), ['members']);
  });
});

describe('logins', () => {
  test('a correct password still works after many correct logins', async () => {
    const account = { name: 'Ida', email: 'ida@example.com', password: 'Correct-horse-9' };
    assert.equal((await call('POST', '/auth/signup', undefined, account)).status, 201);
    for (let i = 0; i < 12; i++) {
      assert.equal((await call('POST', '/auth/login', undefined, { email: account.email, password: account.password })).status, 200);
    }
  });
});

describe('photos', () => {
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

  test('a photo whose file is gone answers 404 and the server stays up', async () => {
    const a = await signUp();
    await call('POST', '/courts', a.token, COURT);
    await call('POST', `/courts/${COURT.id}/members`, a.token);
    const { body } = await call('POST', `/courts/${COURT.id}/photos`, a.token, { data: PNG.toString('base64') });
    rmSync(join(photosDir, `${body.id}.png`));
    assert.equal((await fetch(`${base}/photos/${body.id}`)).status, 404);
    assert.equal((await call('GET', '/health')).status, 200);
  });

  test('uploads stop when the photo storage is full', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'munich-sports-quota-'));
    const small = createApp(openDb(':memory:'), { anonymousAccounts: true, photosDir: dir, signupsPerHour: 1000, maxPhotoBytesTotal: PNG.length + 10 });
    await new Promise<void>((r) => small.listen(0, '127.0.0.1', r));
    const url = `http://127.0.0.1:${(small.address() as AddressInfo).port}`;
    const post = async (path: string, token?: string, body?: unknown) => {
      const res = await fetch(url + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: res.status, body: await res.json() };
    };
    try {
      const { token } = (await post('/auth/anonymous')).body;
      await post('/courts', token, COURT);
      await post(`/courts/${COURT.id}/members`, token);
      assert.equal((await post(`/courts/${COURT.id}/photos`, token, { data: PNG.toString('base64') })).status, 200);
      assert.equal((await post(`/courts/${COURT.id}/photos`, token, { data: PNG.toString('base64') })).status, 507);
    } finally {
      small.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('deleting an account', () => {
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

  test('needs the password, then removes the account, its data, its photo files and its sessions', async () => {
    const account = { name: 'Gone', email: 'gone@example.com', password: 'Correct-horse-9' };
    const { token, user } = (await call('POST', '/auth/signup', undefined, account)).body;
    const other = await signUp();
    await call('POST', '/courts', token, COURT);
    await call('POST', `/courts/${COURT.id}/members`, token);
    await call('POST', '/check-ins', token, { courtId: COURT.id, lat: COURT.lat, lon: COURT.lon });
    const photo = (await call('POST', `/courts/${COURT.id}/photos`, token, { data: PNG.toString('base64') })).body;
    assert.equal((await fetch(`${base}/photos/${photo.id}`)).status, 200);

    assert.equal((await call('POST', '/me/delete', token, { password: 'wrong' })).status, 403);
    assert.equal((await call('GET', '/me', token)).status, 200);
    assert.equal((await call('POST', '/me/delete', token, { password: account.password })).status, 200);

    assert.equal((await call('GET', '/me', token)).status, 401);
    assert.equal((await call('POST', '/auth/login', undefined, { email: account.email, password: account.password })).status, 401);
    assert.equal((await fetch(`${base}/photos/${photo.id}`)).status, 404);
    assert.ok(!readdirSync(photosDir).some((f) => f.startsWith(photo.id)));
    const state = (await call('GET', '/state', other.token)).body;
    assert.ok(!JSON.stringify(state).includes(user.id));
    // The email is free again.
    assert.equal((await call('POST', '/auth/signup', undefined, account)).status, 201);
  });

  test('an anonymous account has no password to give', async () => {
    const { token } = await signUp();
    assert.equal((await call('POST', '/me/delete', token)).status, 200);
    assert.equal((await call('GET', '/me', token)).status, 401);
  });
});

describe('anonymous accounts', () => {
  test('are off unless switched on', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'munich-sports-anon-'));
    const srv = createApp(openDb(':memory:'), { photosDir: dir });
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
    try {
      const res = await fetch(`http://127.0.0.1:${(srv.address() as AddressInfo).port}/auth/anonymous`, { method: 'POST' });
      assert.equal(res.status, 404);
    } finally {
      srv.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('sessions', () => {
  test('end after not being used for the idle time, and using them keeps them alive', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'munich-sports-sessions-'));
    const srv = createApp(openDb(':memory:'), { photosDir: dir, sessionIdleMs: 400 });
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
    const url = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
    const req = async (method: string, path: string, token?: string, body?: unknown) => {
      const res = await fetch(url + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: res.status, body: await res.json() };
    };
    try {
      const account = { name: 'Idle', email: 'idle@example.com', password: 'Correct-horse-9' };
      const { token } = (await req('POST', '/auth/signup', undefined, account)).body;
      // Used every 150 ms for 750 ms: longer than the idle time, and still signed in.
      for (let i = 0; i < 5; i++) {
        await wait(150);
        assert.equal((await req('GET', '/me', token)).status, 200);
      }
      await wait(500);
      assert.equal((await req('GET', '/me', token)).status, 401);
      // Logging in again works and gives a new session.
      const again = await req('POST', '/auth/login', undefined, { email: account.email, password: account.password });
      assert.equal(again.status, 200);
      assert.equal((await req('GET', '/me', again.body.token)).status, 200);
    } finally {
      srv.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
