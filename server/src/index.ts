/**
 * Starts the backend on this computer.
 *
 *   cd server && npm install && npm start
 *
 * Env: PORT (8787), HOST (0.0.0.0 = reachable from phones on the same network),
 * DB_PATH (server/data/munich-sports.db), PHOTOS_DIR (server/data/photos),
 * PHOTOS_MAX_MB (1024: all photos together; uploads are refused beyond it),
 * ALLOW_ANONYMOUS (1 switches POST /auth/anonymous on; the app doesn't need it),
 * TRUST_PROXY (behind a reverse proxy, so rate limits use the real client IP: 1 reads the last
 * X-Forwarded-For entry, cloudflare reads CF-Connecting-IP; see deploy/README.md),
 * EXPO_PUSH_URL (a stand-in for Expo's push service, e.g. a local mock; the tests pass pushUrl directly).
 */
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';

import { createApp } from './app.ts';
import { openDb } from './db.ts';

const port = Number(process.env.PORT ?? 8787);
const host = process.env.HOST ?? '0.0.0.0';
const dbPath = process.env.DB_PATH ?? fileURLToPath(new URL('../data/munich-sports.db', import.meta.url));

const db = openDb(dbPath);
const photosDir = process.env.PHOTOS_DIR ?? fileURLToPath(new URL('../data/photos', import.meta.url));
const trustProxy =
  process.env.TRUST_PROXY === 'cloudflare' ? 'cloudflare' : process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true';
const photosMaxMb = Number(process.env.PHOTOS_MAX_MB);
const maxPhotoBytesTotal = Number.isFinite(photosMaxMb) && photosMaxMb > 0 ? photosMaxMb * 1024 * 1024 : undefined;
const anonymousAccounts = process.env.ALLOW_ANONYMOUS === '1';
const server = createApp(db, { pushUrl: process.env.EXPO_PUSH_URL, log: true, photosDir, trustProxy, maxPhotoBytesTotal, anonymousAccounts });

server.listen(port, host, () => {
  console.log(`Munich sports backend running (SQLite: ${dbPath})`);
  // Skip Docker/VM bridges; phones can't reach those.
  const lan = Object.entries(networkInterfaces())
    .filter(([name]) => !/^(docker|br-|veth|virbr|vmnet)/.test(name))
    .flatMap(([, addrs]) => addrs ?? [])
    .filter((i) => i.family === 'IPv4' && !i.internal)
    .map((i) => i.address);
  console.log(`  This computer: http://localhost:${port}`);
  for (const ip of lan) console.log(`  Phones:        EXPO_PUBLIC_API_URL=http://${ip}:${port}`);
});

const shutdown = () => {
  server.close(() => {
    db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 2000).unref();
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
