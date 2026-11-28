/**
 * Demo community for testing and pitching: fake players at the courts around
 * a centre point, with members, 30 days of visits (so leaderboards fill up),
 * people checked in right now (heat on the map), past and upcoming matches,
 * and votes. Demo players have ids starting with "demo-" and can't sign in.
 *
 *   npm run seed                       around Marienplatz (replaces earlier demo data)
 *   npm run seed -- --near 48.15,11.58 around another point
 *   npm run seed -- --remove           remove all demo data
 *
 * Real accounts and their data are never touched. Reload the app afterwards.
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { openDb, tx, type Db } from './db.ts';

type Court = { id: string; sport: string; name?: string; lat: number; lon: number };

const NAMES = [
  'Lena', 'Max', 'Aylin', 'Jonas', 'Sophie', 'Luca', 'Mia', 'Elias', 'Hanna', 'Noah', 'Emre', 'Clara',
  'Felix', 'Yara', 'Paul', 'Ida', 'Mateo', 'Greta', 'Ben', 'Selin', 'Anton', 'Lea', 'Karim', 'Frieda',
];
const SPORTS = new Set(['table_tennis', 'basketball', 'beachvolleyball']);
const TITLES = ['After-work round', 'Sunday doubles', 'Quick game', 'Round the table', '3 on 3, all welcome'];
const MIN = 60000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** Deterministic random numbers, so every seed looks the same. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function removeDemo(db: Db) {
  // Cascades remove their memberships, check-ins, matches, players, votes and tokens.
  return Number(db.prepare("delete from users where id like 'demo-%'").run().changes);
}

export function seedDemo(db: Db, courts: Court[], centre: { lat: number; lon: number }, now = Date.now()) {
  const rand = random(42);
  const pick = <T>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
  const near = courts
    .filter((c) => SPORTS.has(c.sport))
    .sort((a, b) => (a.lat - centre.lat) ** 2 + (a.lon - centre.lon) ** 2 - ((b.lat - centre.lat) ** 2 + (b.lon - centre.lon) ** 2))
    .slice(0, 8);

  const q = {
    user: db.prepare('insert into users (id, token_hash, name, created_at) values (?, ?, ?, ?)'),
    court: db.prepare('insert or ignore into courts (id, sport, name, lat, lon, created_at) values (?, ?, ?, ?, ?, ?)'),
    member: db.prepare('insert or ignore into memberships (court_id, user_id, joined_at) values (?, ?, ?)'),
    checkIn: db.prepare('insert into check_ins (id, court_id, user_id, created_at, until, verified) values (?, ?, ?, ?, ?, 1)'),
    match: db.prepare(
      "insert into matches (id, court_id, sport, title, starts_at, spots, level, note, host_id, created_at) values (?, ?, ?, ?, ?, ?, 'casual', null, ?, ?)",
    ),
    player: db.prepare('insert or ignore into match_players (match_id, user_id, joined_at) values (?, ?, ?)'),
    vote: db.prepare('insert or replace into votes (court_id, topic, user_id, value, updated_at) values (?, ?, ?, ?, ?)'),
  };
  let n = 0;
  const id = (kind: string) => `demo-${kind}-${(n++).toString(36)}-${randomBytes(3).toString('hex')}`;
  const stats = { courts: near.length, players: NAMES.length, visits: 0, hereNow: 0, matches: 0 };

  tx(db, () => {
    removeDemo(db);
    // Token hashes are random, so nobody can sign in as a demo player.
    const users = NAMES.map((name, i) => {
      const userId = `demo-${i}`;
      q.user.run(userId, randomBytes(32).toString('hex'), name, now - 40 * DAY);
      return userId;
    });

    near.forEach((court, i) => {
      q.court.run(court.id, court.sport, court.name ?? null, court.lat, court.lon, now - 40 * DAY);
      // A few players are regulars at several courts, like in real life.
      const members = [...new Set(users.slice(i * 2, i * 2 + 8 + Math.floor(rand() * 10)).concat(users.slice(0, 2)))];
      for (const [k, userId] of members.entries()) {
        q.member.run(court.id, userId, now - (20 + k) * DAY);
        // Keen regulars come most days, others now and then: a real-looking leaderboard.
        const visits = Math.floor(rand() * (k < 3 ? 16 : 6)) + 1;
        for (let v = 0; v < visits; v++) {
          const start = now - (1 + Math.floor(rand() * 29)) * DAY - Math.floor(rand() * 10) * HOUR;
          q.checkIn.run(id('c'), court.id, userId, start, start + HOUR);
          stats.visits++;
        }
      }
      // People there right now (heat on the map), for about an hour.
      const hereNow = [3, 1, 2, 0, 4, 1, 0, 2][i] ?? 0;
      for (let p = 0; p < hereNow; p++) {
        q.checkIn.run(id('c'), court.id, members[p], now - 10 * MIN, now + (50 + 15 * p) * MIN);
        stats.hereNow++;
      }
      // Two past matches and one upcoming one.
      for (const [k, startsAt] of [now - (2 + i) * DAY, now - (5 + i) * DAY, Math.ceil(now / HOUR) * HOUR + (1 + (i % 3)) * HOUR].entries()) {
        const matchId = id('m');
        const host = members[k % members.length];
        q.match.run(matchId, court.id, court.sport, pick(TITLES), startsAt, 4, host, now - 7 * DAY);
        for (const p of [host, members[(k + 1) % members.length], ...(startsAt < now ? [members[(k + 2) % members.length]] : [])]) {
          q.player.run(matchId, p, now - 6 * DAY);
        }
        stats.matches++;
      }
      for (const [k, userId] of members.slice(0, 4).entries()) {
        q.vote.run(court.id, 'access', userId, k === 3 ? 'restricted' : 'public', now);
        q.vote.run(court.id, 'hours', userId, k % 3 === 2 ? '24/7' : 'dusk', now);
      }
    });
  });
  return { ...stats, near: near.map((c) => c.id) };
}

// ---------- CLI ----------

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const db = openDb(process.env.DB_PATH ?? fileURLToPath(new URL('../data/munich-sports.db', import.meta.url)));
  if (args.includes('--remove')) {
    console.log(`Removed ${removeDemo(db)} demo players and everything they did.`);
  } else {
    const nearArg = args[args.indexOf('--near') + 1];
    const [lat, lon] = args.includes('--near') ? nearArg.split(',').map(Number) : [48.1374, 11.5755];
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error('Use --near <lat>,<lon>, e.g. --near 48.15,11.58');
    const courts = JSON.parse(readFileSync(new URL('../../mobile/src/data/courts-snapshot.json', import.meta.url), 'utf8')) as Court[];
    const s = seedDemo(db, courts, { lat, lon });
    console.log(
      `Seeded ${s.players} demo players at ${s.courts} courts near ${lat},${lon}: ${s.visits} past visits, ` +
        `${s.hereNow} playing right now, ${s.matches} matches. Reload the app to see them.`,
    );
  }
  db.close();
}
