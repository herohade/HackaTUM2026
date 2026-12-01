// Abuse cases: things a hostile client can send. Run: npm test
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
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
  server = createApp(openDb(':memory:'), { photosDir, signupsPerHour: 1000 });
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
