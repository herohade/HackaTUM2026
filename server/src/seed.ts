/**
 * Demo community for testing and pitching: fake players at the courts around
 * a centre point, with memberships, 30 days of visits (so leaderboards fill
 * up), people checked in right now (heat on the map), past and upcoming
 * matches, and votes. Demo players have ids starting with "demo-" and nobody
 * can sign in as them.
 *
 *   npm run seed                           1000 players around Marienplatz
 *   npm run seed -- --players 200          fewer players
 *   npm run seed -- --online 150           how many are playing right now (default 4%)
 *   npm run seed -- --near 48.265,11.671   around another point (lat,lon)
 *   npm run seed -- --remove               remove all demo data
 *
 * Running it again replaces the earlier demo data. Real accounts are never
 * touched. Reload the app afterwards.
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { openDb, tx, type Db } from './db.ts';

type Court = { id: string; sport: string; name?: string; lat: number; lon: number };

const FIRST = [
  'Lena', 'Max', 'Aylin', 'Jonas', 'Sophie', 'Luca', 'Mia', 'Elias', 'Hanna', 'Noah', 'Emre', 'Clara', 'Felix', 'Yara',
  'Paul', 'Ida', 'Mateo', 'Greta', 'Ben', 'Selin', 'Anton', 'Lea', 'Karim', 'Frieda', 'Leon', 'Emma', 'Finn', 'Lina',
  'Jakob', 'Marie', 'Tim', 'Nora', 'David', 'Lara', 'Samuel', 'Zoe', 'Ali', 'Amira', 'Moritz', 'Johanna', 'Niklas',
  'Sara', 'Kai', 'Elif', 'Simon', 'Anna', 'Omar', 'Julia', 'Vincent', 'Leonie', 'Tobias', 'Maya', 'Lukas', 'Nina',
  'Jan', 'Ronja', 'Mehmet', 'Pia', 'Oskar', 'Hannah',
];
const INITIALS = 'ABCDEFGHIJKLMNOPRSTUVWZ';
const SPORTS = new Set(['table_tennis', 'basketball', 'beachvolleyball']);
const TITLES = ['After-work round', 'Sunday doubles', 'Quick game', 'Round the table', '3 on 3, all welcome', 'Beginners welcome'];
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

export type SeedOptions = { players?: number; online?: number; now?: number };

export function seedDemo(db: Db, courts: Court[], centre: { lat: number; lon: number }, opts: SeedOptions = {}) {
  const players = Math.max(10, Math.min(opts.players ?? 1000, FIRST.length * INITIALS.length));
  const now = opts.now ?? Date.now();
  // Exactly this many are checked in right now, at their home court.
  const online = Math.max(0, Math.min(opts.online ?? Math.round(players * 0.04), players));
  const rand = random(42);
  const pick = <T>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
  // About 12 players per court: 1000 players → 83 courts around the centre.
  const courtCount = Math.max(2, Math.min(Math.round(players / 12), 150));
  const near = courts
    .filter((c) => SPORTS.has(c.sport))
    .sort((a, b) => (a.lat - centre.lat) ** 2 + (a.lon - centre.lon) ** 2 - ((b.lat - centre.lat) ** 2 + (b.lon - centre.lon) ** 2))
    .slice(0, courtCount);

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
  const id = (kind: string) => `demo-${kind}-${(n++).toString(36)}`;
  const stats = { players, courts: near.length, memberships: 0, visits: 0, hereNow: 0, matches: 0 };
  if (near.length === 0) return { ...stats, near: [] as string[] };

  tx(db, () => {
    removeDemo(db);
    for (const c of near) q.court.run(c.id, c.sport, c.name ?? null, c.lat, c.lon, now - 60 * DAY);

    const membersOf = new Map<string, string[]>(near.map((c) => [c.id, []]));
    const homes: { userId: string; court: Court }[] = [];
    for (let i = 0; i < players; i++) {
      const userId = `demo-${i}`;
      // "Lena K.": unique first name + initial combinations. Random tokens: nobody can sign in.
      const name = `${FIRST[i % FIRST.length]} ${INITIALS[Math.floor(i / FIRST.length) % INITIALS.length]}.`;
      q.user.run(userId, randomBytes(16).toString('hex'), name, now - 60 * DAY);

      // A home court (closer courts get more players) and sometimes a second one.
      const home = near[Math.floor(rand() ** 1.6 * near.length)];
      const courtsOf = rand() < 0.3 ? [home, pick(near)] : [home];
      // Some people are keen (most days), most come now and then.
      const keenness = rand() < 0.15 ? 14 : rand() < 0.5 ? 6 : 2;
      for (const [k, court] of courtsOf.entries()) {
        q.member.run(court.id, userId, now - (5 + Math.floor(rand() * 50)) * DAY);
        membersOf.get(court.id)!.push(userId);
        stats.memberships++;
        const visits = Math.floor(rand() * (k === 0 ? keenness : 2)) + (k === 0 ? 1 : 0);
        for (let v = 0; v < visits; v++) {
          const start = now - (1 + Math.floor(rand() * 29)) * DAY - Math.floor(rand() * 10) * HOUR;
          q.checkIn.run(id('c'), court.id, userId, start, start + HOUR);
          stats.visits++;
        }
      }
      homes.push({ userId, court: home });
    }

    // Who's playing right now (heat on the map): `online` random players at their home court.
    const order = homes.map((h, i) => [rand(), i] as const).sort((a, b) => a[0] - b[0]);
    for (const [, i] of order.slice(0, online)) {
      const { userId, court } = homes[i];
      q.checkIn.run(id('c'), court.id, userId, now - Math.floor(rand() * 30) * MIN, now + (40 + Math.floor(rand() * 60)) * MIN);
      stats.hereNow++;
    }

    for (const court of near) {
      const members = membersOf.get(court.id)!;
      if (members.length < 2) continue;
      // Two past matches and one upcoming one per court.
      const starts = [now - (1 + Math.floor(rand() * 6)) * DAY, now - (8 + Math.floor(rand() * 14)) * DAY, Math.ceil(now / HOUR) * HOUR + (1 + Math.floor(rand() * 30)) * HOUR];
      for (const startsAt of starts) {
        const matchId = id('m');
        const host = pick(members);
        const spots = court.sport === 'basketball' ? 6 : 4;
        q.match.run(matchId, court.id, court.sport, pick(TITLES), startsAt, spots, host, now - 10 * DAY);
        const joined = new Set([host]);
        const want = startsAt < now ? spots - Math.floor(rand() * 2) : 1 + Math.floor(rand() * (spots - 1));
        for (let tries = 0; joined.size < Math.min(want, members.length) && tries < 20; tries++) joined.add(pick(members));
        for (const p of joined) q.player.run(matchId, p, now - 9 * DAY);
        stats.matches++;
      }
      for (const userId of members.slice(0, 5)) {
        q.vote.run(court.id, 'access', userId, rand() < 0.85 ? 'public' : 'restricted', now);
        q.vote.run(court.id, 'hours', userId, rand() < 0.7 ? 'dusk' : '24/7', now);
      }
    }
  });
  return { ...stats, near: near.map((c) => c.id) };
}

// ---------- CLI ----------

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const arg = (flag: string) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);
  const db = openDb(process.env.DB_PATH ?? fileURLToPath(new URL('../data/munich-sports.db', import.meta.url)));
  if (args.includes('--remove')) {
    console.log(`Removed ${removeDemo(db)} demo players and everything they did.`);
  } else {
    const [lat, lon] = (arg('--near') ?? '48.1374,11.5755').split(',').map(Number);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error('Use --near <lat>,<lon>, e.g. --near 48.15,11.58');
    const players = arg('--players') ? Number(arg('--players')) : undefined;
    const online = arg('--online') ? Number(arg('--online')) : undefined;
    const courts = JSON.parse(readFileSync(new URL('../../mobile/src/data/courts-snapshot.json', import.meta.url), 'utf8')) as Court[];
    const started = Date.now();
    const s = seedDemo(db, courts, { lat, lon }, { players, online });
    console.log(
      `Seeded ${s.players} demo players at ${s.courts} courts near ${lat},${lon} in ${Date.now() - started} ms: ` +
        `${s.memberships} memberships, ${s.visits} past visits, ${s.hereNow} playing right now, ${s.matches} matches. ` +
        'Reload the app to see them.',
    );
  }
  db.close();
}
