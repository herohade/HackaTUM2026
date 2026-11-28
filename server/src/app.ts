/**
 * HTTP API + realtime WebSocket for the app (mobile/src/features/community/backend.ts).
 *
 * Auth: POST /auth/signup and /auth/login (email + password) return a session
 * token; POST /auth/anonymous (older clients, tests) still makes a nameless
 * account. Every other route needs `Authorization: Bearer <token>`. Everyone signed in can
 * read community data; you can only change your own.
 * Realtime: clients connect to /realtime?token=…; after every write the server
 * broadcasts {"type":"changed","tables":[…]} and clients reload those tables.
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { join } from 'node:path';
import { WebSocketServer, type WebSocket } from 'ws';

import { DUMMY_HASH, hashPassword, normaliseEmail, passwordProblem, verifyPassword } from './accounts.ts';
import { tx, type Db } from './db.ts';
import { sendPush } from './push.ts';

export const CHECK_IN_RADIUS_M = 150;
const HISTORY_MS = 30 * 86400000;
const SPORTS = new Set(['table_tennis', 'basketball', 'soccer', 'beachvolleyball', 'volleyball', 'tennis', 'skateboard', 'boules']);
const LEVELS = new Set(['casual', 'intermediate', 'competitive']);
const VOTE_VALUES = /^(public|restricted|private|24\/7|dusk|after-school|[0-2][0-9]-[0-2][0-9])$/;
const ACCESS_VALUES = new Set(['public', 'restricted', 'private']);
const TABLES = ['members', 'checkIns', 'matches', 'votes', 'photos'] as const;
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
type Table = (typeof TABLES)[number];

type User = { id: string; name: string };
type Options = { pushUrl?: string; log?: boolean; /** Where uploaded court photos are stored. */ photosDir: string };

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
const bad = (message: string) => new HttpError(400, message);

// ---------- helpers ----------

const hash = (token: string) => createHash('sha256').update(token).digest('hex');

export function distanceM(lat1: number, lon1: number, lat2: number, lon2: number) {
  const r = Math.PI / 180;
  const h =
    Math.sin(((lat2 - lat1) * r) / 2) ** 2 +
    Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
function str(v: unknown, field: string, max: number, min = 1): string {
  if (typeof v !== 'string' || v.trim().length < min || v.length > max) throw bad(`${field} must be ${min}–${max} characters`);
  return v.trim();
}

async function readJson(req: IncomingMessage, maxBytes = 64 * 1024): Promise<Record<string, unknown>> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > maxBytes) throw new HttpError(413, 'Body too large');
    chunks.push(chunk as Buffer);
  }
  if (chunks.length === 0) return {};
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error();
    return parsed as Record<string, unknown>;
  } catch {
    throw bad('Body must be a JSON object');
  }
}

/** JPEG or PNG, by their first bytes (never trust a declared type). */
function imageType(buf: Buffer): 'image/jpeg' | 'image/png' | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  return null;
}

/** Simple fixed-window limit per IP, e.g. for creating accounts. */
function rateLimit(max: number, windowMs: number) {
  const hits = new Map<string, { n: number; reset: number }>();
  return (key: string) => {
    const now = Date.now();
    const h = hits.get(key);
    if (!h || h.reset < now) hits.set(key, { n: 1, reset: now + windowMs });
    else if (++h.n > max) throw new HttpError(429, 'Too many requests, try again later');
  };
}

// ---------- server ----------

export function createApp(db: Db, opts: Options) {
  const limitSignups = rateLimit(30, 3600000);
  const limitEmailSignups = rateLimit(30, 3600000);
  // Password guessing: per phone/IP and per account.
  const limitLogins = rateLimit(20, 15 * 60000);
  const limitLoginEmail = rateLimit(10, 15 * 60000);
  const limitPhotos = rateLimit(10, 3600000);
  mkdirSync(opts.photosDir, { recursive: true });
  const photoFile = (id: string, mime: string) => join(opts.photosDir, `${id}.${mime === 'image/png' ? 'png' : 'jpg'}`);

  const q = {
    userByToken: db.prepare('select id, name from users where token_hash = ?'),
    userBySession: db.prepare('select u.id, u.name from sessions s join users u on u.id = s.user_id where s.token_hash = ?'),
    insertSession: db.prepare('insert into sessions (token_hash, user_id, created_at) values (?, ?, ?)'),
    deleteSession: db.prepare('delete from sessions where token_hash = ?'),
    userByEmail: db.prepare('select id, password_hash from users where email = ?'),
    insertEmailUser: db.prepare(
      'insert into users (id, token_hash, name, created_at, email, password_hash) values (?, ?, ?, ?, ?, ?)',
    ),
    profile: db.prepare('select id, name, email, home_court_id as homeCourtId, district from users where id = ?'),
    setHome: db.prepare('update users set home_court_id = ?, district = ? where id = ?'),
    insertUser: db.prepare('insert into users (id, token_hash, name, created_at) values (?, ?, ?, ?)'),
    rename: db.prepare('update users set name = ? where id = ?'),
    court: db.prepare('select * from courts where id = ?'),
    insertCourt: db.prepare('insert or ignore into courts (id, sport, name, lat, lon, created_at) values (?, ?, ?, ?, ?, ?)'),
    join: db.prepare('insert or ignore into memberships (court_id, user_id, joined_at) values (?, ?, ?)'),
    leave: db.prepare('delete from memberships where court_id = ? and user_id = ?'),
    endCheckIns: db.prepare('update check_ins set until = ? where user_id = ? and until > ?'),
    insertCheckIn: db.prepare('insert into check_ins (id, court_id, user_id, created_at, until, verified) values (?, ?, ?, ?, ?, ?)'),
    insertMatch: db.prepare(
      'insert into matches (id, court_id, sport, title, starts_at, spots, level, note, host_id, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ),
    match: db.prepare('select * from matches where id = ?'),
    deleteMatch: db.prepare('delete from matches where id = ?'),
    playerCount: db.prepare('select count(*) as n from match_players where match_id = ?'),
    addPlayer: db.prepare('insert or ignore into match_players (match_id, user_id, joined_at) values (?, ?, ?)'),
    removePlayer: db.prepare('delete from match_players where match_id = ? and user_id = ?'),
    upsertVote: db.prepare(
      'insert into votes (court_id, topic, user_id, value, updated_at) values (?, ?, ?, ?, ?) on conflict (court_id, topic, user_id) do update set value = excluded.value, updated_at = excluded.updated_at',
    ),
    deleteVote: db.prepare('delete from votes where court_id = ? and topic = ? and user_id = ?'),
    upsertToken: db.prepare(
      'insert into push_tokens (token, user_id, updated_at) values (?, ?, ?) on conflict (token) do update set user_id = excluded.user_id, updated_at = excluded.updated_at',
    ),
    memberTokens: db.prepare(
      'select t.token from push_tokens t join memberships m on m.user_id = t.user_id where m.court_id = ? and m.user_id != ?',
    ),
    // reads for the app
    members: db.prepare('select court_id as courtId, user_id as userId, joined_at as joinedAt from memberships'),
    checkIns: db.prepare(
      'select c.id, c.court_id as courtId, c.user_id as userId, u.name, c.created_at as createdAt, c.until, c.verified from check_ins c join users u on u.id = c.user_id where c.created_at >= ? order by c.created_at',
    ),
    matches: db.prepare(
      'select m.id, m.court_id as courtId, m.sport, m.title, m.starts_at as startsAt, m.spots, m.level, m.note, m.host_id as hostId, u.name as hostName from matches m join users u on u.id = m.host_id where m.starts_at >= ? order by m.starts_at',
    ),
    players: db.prepare(
      'select p.match_id as matchId, p.user_id as id, u.name from match_players p join users u on u.id = p.user_id join matches m on m.id = p.match_id where m.starts_at >= ? order by p.joined_at',
    ),
    votes: db.prepare('select court_id as courtId, topic, value, user_id as userId from votes'),
    isMember: db.prepare('select 1 as yes from memberships where court_id = ? and user_id = ?'),
    insertPhoto: db.prepare('insert into court_photos (id, court_id, user_id, mime, bytes, created_at) values (?, ?, ?, ?, ?, ?)'),
    photo: db.prepare('select * from court_photos where id = ?'),
    deletePhoto: db.prepare('delete from court_photos where id = ?'),
    photos: db.prepare(
      'select p.id, p.court_id as courtId, p.user_id as userId, u.name, p.created_at as createdAt from court_photos p join users u on u.id = p.user_id order by p.created_at desc',
    ),
  };

  const readers: Record<Table, () => unknown> = {
    members: () => q.members.all(),
    checkIns: () =>
      q.checkIns.all(Date.now() - HISTORY_MS).map((r) => ({
        id: r.id,
        courtId: r.courtId,
        user: { id: r.userId, name: r.name },
        createdAt: r.createdAt,
        until: r.until,
        verified: r.verified === 1,
      })),
    matches: () => {
      const since = Date.now() - HISTORY_MS;
      const players = new Map<string, User[]>();
      for (const p of q.players.all(since)) {
        const list = players.get(p.matchId as string) ?? [];
        list.push({ id: p.id as string, name: p.name as string });
        players.set(p.matchId as string, list);
      }
      return q.matches.all(since).map((m) => ({
        id: m.id,
        courtId: m.courtId,
        sport: m.sport,
        title: m.title,
        startsAt: m.startsAt,
        spots: m.spots,
        level: m.level,
        ...(m.note ? { note: m.note } : {}),
        host: { id: m.hostId, name: m.hostName },
        players: players.get(m.id as string) ?? [],
      }));
    },
    votes: () => q.votes.all(),
    photos: () =>
      q.photos.all().map((r) => ({ id: r.id, courtId: r.courtId, user: { id: r.userId, name: r.name }, createdAt: r.createdAt })),
  };

  // ----- realtime -----
  const sockets = new Set<WebSocket>();
  const broadcast = (...tables: Table[]) => {
    const msg = JSON.stringify({ type: 'changed', tables });
    for (const ws of sockets) if (ws.readyState === ws.OPEN) ws.send(msg);
  };

  const userFor = (token: string | undefined): User | undefined => {
    if (!token) return undefined;
    const h = hash(token);
    // Email sessions first; anonymous accounts keep their single token on the user row.
    return (q.userBySession.get(h) ?? q.userByToken.get(h)) as User | undefined;
  };

  /** A new session for this phone; returns the token (only its hash is stored). */
  const newSession = (userId: string) => {
    const token = randomBytes(32).toString('hex');
    q.insertSession.run(hash(token), userId, Date.now());
    return token;
  };

  async function signUp(body: Record<string, unknown>) {
    const name = str(body.name, 'name', 24);
    const email = normaliseEmail(body.email);
    if (!email) throw bad('Enter a valid email address');
    const problem = passwordProblem(body.password);
    if (problem) throw bad(problem);
    if (q.userByEmail.get(email)) throw new HttpError(409, 'An account with this email already exists');
    const passwordHash = await hashPassword(body.password as string);
    const id = randomUUID();
    const token = tx(db, () => {
      // token_hash is required on users; email accounts log in through sessions, so it gets an unused random value.
      q.insertEmailUser.run(id, hash(randomBytes(32).toString('hex')), name, Date.now(), email, passwordHash);
      return newSession(id);
    });
    return { user: q.profile.get(id), token };
  }

  async function logIn(body: Record<string, unknown>) {
    const email = normaliseEmail(body.email);
    if (email) limitLoginEmail(email);
    const row = email ? (q.userByEmail.get(email) as { id: string; password_hash: string | null } | undefined) : undefined;
    const password = typeof body.password === 'string' ? body.password.slice(0, 200) : '';
    // Always run scrypt, so a wrong email takes as long as a wrong password.
    const ok = await verifyPassword(password, row?.password_hash ?? DUMMY_HASH);
    if (!row || !row.password_hash || !ok) throw new HttpError(401, 'Email or password is wrong');
    return { user: q.profile.get(row.id), token: newSession(row.id) };
  }

  function needCourt(id: unknown) {
    if (typeof id !== 'string' || !q.court.get(id)) throw new HttpError(404, 'Unknown court; send it to POST /courts first');
    return q.court.get(id) as { id: string; sport: string; name: string | null; lat: number; lon: number };
  }

  // ----- routes -----
  type Ctx = { user: User; token: string; body: Record<string, unknown>; params: string[]; url: URL };
  type Handler = (ctx: Ctx) => unknown;
  const routes: { method: string; pattern: RegExp; handler: Handler; maxBody?: number }[] = [];
  const route = (method: string, path: string, handler: Handler, maxBody?: number) =>
    routes.push({ method, pattern: new RegExp(`^${path.replace(/:\w+/g, '([^/]+)')}$`), handler, maxBody });

  route('GET', '/me', ({ user }) => q.profile.get(user.id));

  route('POST', '/auth/logout', ({ token }) => {
    q.deleteSession.run(hash(token));
    return { ok: true };
  });

  route('POST', '/me/home', ({ user, body }) => {
    q.setHome.run(str(body.courtId, 'courtId', 80), str(body.district, 'district', 40), user.id);
    return q.profile.get(user.id);
  });

  route('POST', '/me/name', ({ user, body }) => {
    const name = str(body.name, 'name', 30);
    q.rename.run(name, user.id);
    broadcast('checkIns', 'matches');
    return { id: user.id, name };
  });

  route('GET', '/state', ({ url }) => {
    const wanted = (url.searchParams.get('tables') ?? TABLES.join(',')).split(',');
    const out: Record<string, unknown> = {};
    for (const t of wanted) {
      if (!(TABLES as readonly string[]).includes(t)) throw bad(`Unknown table ${t}`);
      out[t] = readers[t as Table]();
    }
    return out;
  });

  route('POST', '/courts', ({ body }) => {
    const id = str(body.id, 'id', 80);
    if (typeof body.sport !== 'string' || !SPORTS.has(body.sport)) throw bad('Unknown sport');
    if (!isNum(body.lat) || !isNum(body.lon) || Math.abs(body.lat) > 90 || Math.abs(body.lon) > 180) throw bad('lat/lon required');
    const name = typeof body.name === 'string' && body.name.trim() ? str(body.name, 'name', 120) : null;
    // First writer wins: later calls can't move an existing court.
    q.insertCourt.run(id, body.sport, name, body.lat, body.lon, Date.now());
    return { ok: true };
  });

  route('POST', '/courts/:id/members', ({ user, params }) => {
    const court = needCourt(params[0]);
    q.join.run(court.id, user.id, Date.now());
    broadcast('members');
    return { ok: true };
  });

  route('DELETE', '/courts/:id/members', ({ user, params }) => {
    q.leave.run(params[0], user.id);
    broadcast('members');
    return { ok: true };
  });

  route('POST', '/check-ins', ({ user, body }) => {
    const court = needCourt(body.courtId);
    const minutes = Math.min(Math.max(isNum(body.minutes) ? Math.round(body.minutes) : 60, 15), 240);
    // The position is only used here and never stored.
    const distance = isNum(body.lat) && isNum(body.lon) ? distanceM(body.lat, body.lon, court.lat, court.lon) : null;
    const verified = distance != null && distance <= CHECK_IN_RADIUS_M;
    const now = Date.now();
    const id = randomUUID();
    tx(db, () => {
      q.endCheckIns.run(now, user.id, now);
      q.insertCheckIn.run(id, court.id, user.id, now, now + minutes * 60000, verified ? 1 : 0);
    });
    broadcast('checkIns');
    if (verified) notifyMembers(court, user);
    return { id, verified, until: now + minutes * 60000 };
  });

  route('POST', '/check-out', ({ user }) => {
    const now = Date.now();
    q.endCheckIns.run(now, user.id, now);
    broadcast('checkIns');
    return { ok: true };
  });

  route('POST', '/matches', ({ user, body }) => {
    const court = needCourt(body.courtId);
    const title = str(body.title, 'title', 60);
    if (!isNum(body.startsAt)) throw bad('startsAt required');
    if (!isNum(body.spots) || body.spots < 2 || body.spots > 22 || !Number.isInteger(body.spots)) throw bad('spots must be 2–22');
    const level = typeof body.level === 'string' && LEVELS.has(body.level) ? body.level : 'casual';
    const note = typeof body.note === 'string' && body.note.trim() ? str(body.note, 'note', 280) : null;
    const id = randomUUID();
    const now = Date.now();
    tx(db, () => {
      q.insertMatch.run(id, court.id, court.sport, title, body.startsAt as number, body.spots as number, level, note, user.id, now);
      q.addPlayer.run(id, user.id, now); // the host plays
    });
    broadcast('matches');
    return { id };
  });

  route('POST', '/matches/:id/players', ({ user, params }) => {
    tx(db, () => {
      const match = q.match.get(params[0]) as { spots: number } | undefined;
      if (!match) throw new HttpError(404, 'Unknown match');
      const { n } = q.playerCount.get(params[0]) as { n: number };
      if (n >= match.spots) throw new HttpError(409, 'Match is full');
      q.addPlayer.run(params[0], user.id, Date.now());
    });
    broadcast('matches');
    return { ok: true };
  });

  /** Leaving as the host cancels the match. */
  route('DELETE', '/matches/:id/players', ({ user, params }) => {
    const match = q.match.get(params[0]) as { host_id: string } | undefined;
    if (!match) throw new HttpError(404, 'Unknown match');
    if (match.host_id === user.id) q.deleteMatch.run(params[0]);
    else q.removePlayer.run(params[0], user.id);
    broadcast('matches');
    return { ok: true };
  });

  /** value null takes your vote back. */
  route('PUT', '/votes', ({ user, body }) => {
    const court = needCourt(body.courtId);
    if (body.topic !== 'access' && body.topic !== 'hours') throw bad('topic must be access or hours');
    if (body.value === null) {
      q.deleteVote.run(court.id, body.topic, user.id);
    } else {
      const value = body.value;
      const valid =
        typeof value === 'string' &&
        VOTE_VALUES.test(value) &&
        (body.topic === 'access' ? ACCESS_VALUES.has(value) : !ACCESS_VALUES.has(value));
      if (!valid) throw bad('Invalid vote');
      q.upsertVote.run(court.id, body.topic, user.id, value, Date.now());
    }
    broadcast('votes');
    return { ok: true };
  });

  route('POST', '/push-tokens', ({ user, body }) => {
    const token = str(body.token, 'token', 200);
    if (!/^Expo(nent)?PushToken\[.+\]$/.test(token)) throw bad('Not an Expo push token');
    // A token moves to the new account after a reinstall.
    q.upsertToken.run(token, user.id, Date.now());
    return { ok: true };
  });

  /** Members add photos of their court. Body: { data: base64 JPEG/PNG }. */
  route(
    'POST',
    '/courts/:id/photos',
    ({ user, body, params }) => {
      const court = needCourt(params[0]);
      if (!q.isMember.get(court.id, user.id)) throw new HttpError(403, 'Join this court to add photos');
      if (typeof body.data !== 'string') throw bad('data (base64 image) required');
      const buf = Buffer.from(body.data, 'base64');
      if (buf.length > MAX_PHOTO_BYTES) throw new HttpError(413, 'Photo too large (max 2 MB)');
      const mime = imageType(buf);
      if (!mime) throw bad('Only JPEG or PNG photos');
      limitPhotos(user.id);
      const id = randomUUID();
      writeFileSync(photoFile(id, mime), buf);
      q.insertPhoto.run(id, court.id, user.id, mime, buf.length, Date.now());
      broadcast('photos');
      return { id };
    },
    4 * 1024 * 1024, // base64 of a 2 MB photo
  );

  route('DELETE', '/photos/:id', ({ user, params }) => {
    const photo = q.photo.get(params[0]) as { id: string; user_id: string; mime: string } | undefined;
    if (!photo) throw new HttpError(404, 'Unknown photo');
    if (photo.user_id !== user.id) throw new HttpError(403, 'You can only remove your own photos');
    q.deletePhoto.run(photo.id);
    rmSync(photoFile(photo.id, photo.mime), { force: true });
    broadcast('photos');
    return { ok: true };
  });

  function notifyMembers(court: { id: string; sport: string; name: string | null }, who: User) {
    const tokens = (q.memberTokens.all(court.id, who.id) as { token: string }[]).map((t) => t.token);
    if (tokens.length === 0) return;
    sendPush(tokens, court, who.name, opts.pushUrl).catch((e) => console.error('Push failed:', e));
  }

  // ----- HTTP plumbing -----
  async function handle(req: IncomingMessage, res: ServerResponse) {
    const started = Date.now();
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
      if (opts.log) console.log(`${req.method} ${req.url?.split('?')[0]} ${status} ${Date.now() - started}ms`);
    };
    try {
      if (req.method === 'OPTIONS') return send(204, null);
      const url = new URL(req.url ?? '/', 'http://localhost');
      if (req.method === 'GET' && url.pathname === '/health') return send(200, { ok: true });

      // Photo files are public by their unguessable id, so <Image> can load them without headers.
      const photoMatch = req.method === 'GET' ? /^\/photos\/([0-9a-f-]{36})$/.exec(url.pathname) : null;
      if (photoMatch) {
        const photo = q.photo.get(photoMatch[1]) as { id: string; mime: string } | undefined;
        if (!photo) throw new HttpError(404, 'Unknown photo');
        res.writeHead(200, { 'Content-Type': photo.mime, 'Cache-Control': 'public, max-age=31536000, immutable' });
        res.end(readFileSync(photoFile(photo.id, photo.mime)));
        if (opts.log) console.log(`GET /photos/… 200 ${Date.now() - started}ms`);
        return;
      }

      if (req.method === 'POST' && url.pathname === '/auth/anonymous') {
        limitSignups(req.socket.remoteAddress ?? '?');
        const token = randomBytes(32).toString('hex');
        const id = randomUUID();
        const name = `Player ${id.slice(0, 4).toUpperCase()}`;
        q.insertUser.run(id, hash(token), name, Date.now());
        return send(201, { user: { id, name }, token });
      }

      if (req.method === 'POST' && url.pathname === '/auth/signup') {
        limitEmailSignups(req.socket.remoteAddress ?? '?');
        return send(201, await signUp(await readJson(req, 4096)));
      }
      if (req.method === 'POST' && url.pathname === '/auth/login') {
        limitLogins(req.socket.remoteAddress ?? '?');
        return send(200, await logIn(await readJson(req, 4096)));
      }

      const token = req.headers.authorization?.replace(/^Bearer /, '') ?? '';
      const user = userFor(token);
      if (!user) throw new HttpError(401, 'Log in first');
      const r = routes.find((x) => x.method === req.method && x.pattern.test(url.pathname));
      if (!r) throw new HttpError(404, 'Not found');
      const params = (url.pathname.match(r.pattern) ?? []).slice(1).map(decodeURIComponent);
      const body = req.method === 'GET' || req.method === 'DELETE' ? {} : await readJson(req, r.maxBody);
      return send(200, await r.handler({ user, token, body, params, url }));
    } catch (e) {
      if (e instanceof HttpError) return send(e.status, { error: e.message });
      // SQLite CHECK / FK failures are client errors too.
      if (e instanceof Error && /constraint/i.test(e.message)) return send(400, { error: 'Invalid data' });
      console.error(e);
      return send(500, { error: 'Server error' });
    }
  }

  const server: Server = createServer((req, res) => void handle(req, res));
  const wss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname !== '/realtime' || !userFor(url.searchParams.get('token') ?? undefined)) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      sockets.add(ws);
      ws.on('close', () => sockets.delete(ws));
      ws.send(JSON.stringify({ type: 'hello' }));
    });
  });
  // Keep idle connections alive through NATs and phones going to sleep.
  const ping = setInterval(() => sockets.forEach((ws) => ws.ping()), 25000);
  server.on('close', () => {
    clearInterval(ping);
    sockets.forEach((ws) => ws.terminate());
  });

  return server;
}
