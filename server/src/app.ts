/**
 * HTTP API + realtime WebSocket for the app (mobile/src/features/community/backend.ts).
 *
 * Auth: POST /auth/signup and /auth/login (email + password) return a session
 * token; POST /auth/anonymous makes a nameless account, only when switched on
 * (Options.anonymousAccounts: the tests, old clients). Every other route needs `Authorization: Bearer <token>`. Everyone signed in can
 * read community data; you can only change your own. POST /me/delete removes the account.
 * Realtime: clients connect to /realtime?token=…; after every write the server
 * broadcasts {"type":"changed","tables":[…]} and clients reload those tables.
 * Courts: GET /courts (no token) answers from the Overpass cache in
 * courts-cache.ts and refreshes it in the background at most once a day.
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { join } from 'node:path';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';

import { DUMMY_HASH, hashPassword, normaliseEmail, passwordProblem, verifyPassword } from './accounts.ts';
import { CourtsCache, type Court } from './courts-cache.ts';
import { tx, type Db } from './db.ts';
import { sendPush } from './push.ts';

const CHECK_IN_RADIUS_M = 150;
const REQUEST_SECONDS = 20;
const ANSWER_WINDOW_MS = 86400000;
const HISTORY_MS = 30 * 86400000;
const SPORTS = new Set(['table_tennis', 'basketball', 'soccer', 'beachvolleyball', 'volleyball', 'tennis', 'skateboard', 'boules']);
const LEVELS = new Set(['casual', 'intermediate', 'competitive']);
const VOTE_VALUES = /^(public|restricted|private|24\/7|dusk|after-school|[0-2][0-9]-[0-2][0-9])$/;
const ACCESS_VALUES = new Set(['public', 'restricted', 'private']);
/** The avatar colours the app offers (mobile/src/features/profile/profile.ts, AVATAR_COLOR_IDS). */
const AVATAR_COLORS = ['violet', 'teal', 'orange', 'pink', 'blue'];

const TABLES = ['members', 'checkIns', 'matches', 'votes', 'photos', 'buddyRequests', 'games'] as const;
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
type Table = (typeof TABLES)[number];

type User = { id: string; name: string };
type Options = {
  pushUrl?: string;
  log?: boolean;
  /** Where uploaded court photos are stored. */
  photosDir: string;
  /**
   * POST /auth/anonymous: an account without email or password. Off by default: the app signs up
   * with an email, and a nameless account is the cheapest way to read everyone's check-ins.
   */
  anonymousAccounts?: boolean;
  /** Anonymous sign-ups per IP per hour (default 30); the tests make many accounts from one IP. */
  signupsPerHour?: number;
  /**
   * A session ends when it hasn't been used for this long (default 90 days), so a token left on a
   * lost or sold phone stops working. Using the app keeps it alive. The tests pass a short time.
   */
  sessionIdleMs?: number;
  /** All photos together may use this much disk (default 1 GiB); uploads are refused beyond it. */
  maxPhotoBytesTotal?: number;
  /**
   * Behind a reverse proxy: take the client's IP for the rate limits from the proxy's header instead
   * of the socket, which is always the proxy. Only set this when every request comes through the
   * proxy, or anyone could pick their own IP.
   *   true         the last entry of X-Forwarded-For, the one the proxy itself added (nginx, Traefik,
   *                a Cloudflare Tunnel). Earlier entries are whatever the client sent.
   *   'cloudflare' Cloudflare's CF-Connecting-IP. Only when Cloudflare is the only way in (a tunnel),
   *                and needed when another proxy sits between Cloudflare and this server.
   */
  trustProxy?: boolean | 'cloudflare';
  /** How GET /courts gets fresh court data; the tests inject a fast fake. */
  courtsFetch?: () => Promise<Court[]>;
  /** For the tests: how old the /courts cache may get before a refresh starts. Default 24 h. */
  courtsTtlMs?: number;
};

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

function distanceM(lat1: number, lon1: number, lat2: number, lon2: number) {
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

/**
 * How a game is scored, by sport; same rule as mobile/src/features/games/format.ts, keep them in step.
 * Set sports: best of `bestOf` sets, the score is sets won. Others: one game, the score is points or
 * goals (up to MAX_POINTS each), and only football can end in a draw.
 */
const SET_SPORTS = ['table_tennis', 'tennis', 'volleyball', 'beachvolleyball'];
const DRAW_SPORTS = ['soccer'];
const MAX_POINTS = 199;

/** A finished score for this game's sport. */
function isCompleteScore(score: unknown, sport: string, bestOf: 1 | 3): score is [number, number] {
  if (!Array.isArray(score) || score.length !== 2) return false;
  const [a, b] = score;
  if (typeof a !== 'number' || typeof b !== 'number' || !Number.isInteger(a) || !Number.isInteger(b) || Math.min(a, b) < 0) return false;
  if (SET_SPORTS.includes(sport)) {
    const toWin = Math.ceil(bestOf / 2);
    return Math.max(a, b) === toWin && Math.min(a, b) < toWin;
  }
  if (Math.max(a, b) > MAX_POINTS) return false;
  return DRAW_SPORTS.includes(sport) || a !== b;
}

/**
 * Simple fixed-window limit per key (an IP, an account, an email).
 * limit(key) counts one and throws 429 when over; limit.take(key) counts one and answers whether it
 * was still allowed; limit.full(key) only looks.
 */
type Limit = ((key: string) => void) & { take: (key: string) => boolean; full: (key: string) => boolean };
function rateLimit(max: number, windowMs: number): Limit {
  const hits = new Map<string, { n: number; reset: number }>();
  let nextSweep = 0;
  const take = (key: string) => {
    const now = Date.now();
    // Forget finished windows now and then, or every key ever seen stays in memory.
    if (now >= nextSweep) {
      for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
      nextSweep = now + windowMs;
    }
    const h = hits.get(key);
    if (!h || h.reset < now) {
      hits.set(key, { n: 1, reset: now + windowMs });
      return max >= 1;
    }
    return ++h.n <= max;
  };
  const full = (key: string) => {
    const h = hits.get(key);
    return !!h && h.reset >= Date.now() && h.n >= max;
  };
  const limit = (key: string) => {
    if (!take(key)) throw new HttpError(429, 'Too many requests, try again later');
  };
  return Object.assign(limit, { take, full });
}

// ---------- server ----------

export function createApp(db: Db, opts: Options) {
  /** Who a request is from, for rate limits (see Options.trustProxy). */
  const clientIp = (req: IncomingMessage): string => {
    if (opts.trustProxy === 'cloudflare') {
      const cf = req.headers['cf-connecting-ip'];
      if (typeof cf === 'string' && cf.trim()) return cf.trim();
    } else if (opts.trustProxy) {
      const forwarded = req.headers['x-forwarded-for'];
      // The last entry: a proxy appends the address it saw, so everything before it came from the client.
      const last = (Array.isArray(forwarded) ? forwarded.join(',') : forwarded)?.split(',').pop()?.trim();
      if (last) return last;
    }
    return req.socket.remoteAddress ?? '?';
  };
  const limitSignups = rateLimit(opts.signupsPerHour ?? 30, 3600000);
  const limitEmailSignups = rateLimit(30, 3600000);
  // Password guessing: per phone/IP and per account.
  const limitLogins = rateLimit(20, 15 * 60000);
  // Only wrong passwords count. Per email and IP, so a stranger's guesses don't lock the owner out;
  // the per-email total still bounds guessing from many IPs.
  const failedLoginsFromIp = rateLimit(10, 15 * 60000);
  const failedLoginsForEmail = rateLimit(100, 15 * 60000);
  const limitPhotos = rateLimit(10, 3600000);
  // Accounts are free, so the per-account limit alone doesn't bound one sender.
  const limitPhotosPerIp = rateLimit(30, 3600000);
  const maxPhotoBytesTotal = opts.maxPhotoBytesTotal ?? 1024 * 1024 * 1024;
  const MAX_PHOTOS_PER_COURT = 30;
  // Writes of any kind per account, and the ones other people get to see or be notified about.
  const limitWrites = rateLimit(300, 5 * 60000);
  const limitNewCourts = rateLimit(10, 3600000);
  const limitCheckIns = rateLimit(20, 3600000);
  const limitMatches = rateLimit(20, 3600000);
  const limitBuddyRequests = rateLimit(60, 3600000);
  /** One "is at your court" push per person and court in half an hour. */
  const limitCheckInPush = rateLimit(1, 30 * 60000);
  const MAX_PUSH_TOKENS_PER_USER = 5;
  const sessionIdleMs = opts.sessionIdleMs ?? 90 * 86400000;
  /** How stale "last used" may get before it is written again: a day, or less for a short idle time. */
  const SESSION_TOUCH_MS = Math.min(86400000, sessionIdleMs / 4);
  const limitDeleteAttempts = rateLimit(5, 15 * 60000);
  const courtsCache = new CourtsCache(db, { fetchCourts: opts.courtsFetch, ttlMs: opts.courtsTtlMs });
  mkdirSync(opts.photosDir, { recursive: true });
  const photoFile = (id: string, mime: string) => join(opts.photosDir, `${id}.${mime === 'image/png' ? 'png' : 'jpg'}`);

  const q = {
    userByToken: db.prepare('select id, name from users where token_hash = ?'),
    userBySession: db.prepare(
      'select u.id, u.name, coalesce(s.last_used_at, s.created_at) as usedAt from sessions s join users u on u.id = s.user_id where s.token_hash = ?',
    ),
    touchSession: db.prepare('update sessions set last_used_at = ? where token_hash = ?'),
    deleteIdleSessions: db.prepare('delete from sessions where coalesce(last_used_at, created_at) < ?'),
    insertSession: db.prepare('insert into sessions (token_hash, user_id, created_at) values (?, ?, ?)'),
    deleteSession: db.prepare('delete from sessions where token_hash = ?'),
    userByEmail: db.prepare('select id, password_hash from users where email = ?'),
    passwordHash: db.prepare('select password_hash from users where id = ?'),
    deleteUser: db.prepare('delete from users where id = ?'),
    photosByUser: db.prepare('select id, mime from court_photos where user_id = ?'),
    insertEmailUser: db.prepare(
      'insert into users (id, token_hash, name, created_at, email, password_hash) values (?, ?, ?, ?, ?, ?)',
    ),
    profile: db.prepare('select id, name, email, home_court_id as homeCourtId, district, avatar_color as avatarColor from users where id = ?'),
    setAvatar: db.prepare('update users set avatar_color = ? where id = ?'),
    setHome: db.prepare('update users set home_court_id = ?, district = ? where id = ?'),
    userById: db.prepare('select id, name from users where id = ?'),
    insertUser: db.prepare('insert into users (id, token_hash, name, created_at) values (?, ?, ?, ?)'),
    rename: db.prepare('update users set name = ? where id = ?'),
    court: db.prepare('select * from courts where id = ?'),
    insertCourt: db.prepare('insert or ignore into courts (id, sport, name, lat, lon, created_at) values (?, ?, ?, ?, ?, ?)'),
    // A court from the map data: its real place replaces whatever a client registered under that id before.
    upsertKnownCourt: db.prepare(
      'insert into courts (id, sport, name, lat, lon, created_at) values (?, ?, ?, ?, ?, ?) ' +
        'on conflict (id) do update set sport = excluded.sport, lat = excluded.lat, lon = excluded.lon',
    ),
    trimPushTokens: db.prepare(
      'delete from push_tokens where user_id = ? and token not in (select token from push_tokens where user_id = ? order by updated_at desc limit ?)',
    ),
    photoBytesTotal: db.prepare('select coalesce(sum(bytes), 0) as n from court_photos'),
    photoCountForCourt: db.prepare('select count(*) as n from court_photos where court_id = ?'),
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
    buddyRequest: db.prepare('select * from buddy_requests where id = ?'),
    pendingRequestBetween: db.prepare(
      'select * from buddy_requests where court_id = ? and answer_kind is null and expires_at > ? and ((from_user_id = ? and to_user_id = ?) or (from_user_id = ? and to_user_id = ?)) order by created_at desc limit 1',
    ),
    insertBuddyRequest: db.prepare(
      'insert into buddy_requests (id, court_id, sport, from_user_id, to_user_id, created_at, expires_at) values (?, ?, ?, ?, ?, ?, ?)',
    ),
    answerBuddyRequest: db.prepare('update buddy_requests set answer_kind = ?, answer_at = ?, game_id = ? where id = ?'),
    game: db.prepare('select * from games where id = ?'),
    insertGame: db.prepare(
      'insert into games (id, court_id, sport, player_a_id, player_b_id, created_at, best_of, request_id, decider_of, result_kind) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ),
    setGameResultKind: db.prepare('update games set result_kind = ?, friendly_at = ? where id = ?'),
    setGameDeciderId: db.prepare('update games set decider_id = ? where id = ?'),
    gameEntriesFor: db.prepare('select user_id, score_a, score_b, entered_at from game_entries where game_id = ? order by entered_at'),
    upsertGameEntry: db.prepare(
      'insert into game_entries (game_id, user_id, score_a, score_b, entered_at) values (?, ?, ?, ?, ?) on conflict (game_id, user_id) do update set score_a = excluded.score_a, score_b = excluded.score_b, entered_at = excluded.entered_at',
    ),
    deleteGameEntries: db.prepare('delete from game_entries where game_id = ?'),
    deleteGame: db.prepare('delete from games where id = ?'),
    // A cancelled game's request no longer points at it, so a repeated accept can't hand out a deleted game.
    unlinkCancelledGame: db.prepare("update buddy_requests set answer_kind = 'declined', game_id = null where game_id = ?"),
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
    buddyRequestsForUser: db.prepare(
      `select r.id, r.court_id as courtId, r.sport,
              r.from_user_id as fromId, uf.name as fromName,
              r.to_user_id as toId, ut.name as toName,
              r.created_at as createdAt, r.expires_at as expiresAt,
              r.answer_kind as answerKind, r.answer_at as answerAt, r.game_id as gameId
       from buddy_requests r
       join users uf on uf.id = r.from_user_id
       join users ut on ut.id = r.to_user_id
       where (r.from_user_id = ? or r.to_user_id = ?) and r.created_at >= ?
       order by r.created_at`,
    ),
    games: db.prepare(
      `select g.id, g.court_id as courtId, g.sport,
              g.player_a_id as playerAId, ua.name as playerAName,
              g.player_b_id as playerBId, ub.name as playerBName,
              g.created_at as createdAt, g.best_of as bestOf,
              g.request_id as requestId, g.decider_of as deciderOf, g.decider_id as deciderId,
              g.result_kind as resultKind, g.friendly_at as friendlyAt
       from games g
       join users ua on ua.id = g.player_a_id
       join users ub on ub.id = g.player_b_id
       where g.created_at >= ?
       order by g.created_at`,
    ),
    gameEntriesSince: db.prepare(
      `select e.game_id as gameId, e.user_id as userId, e.score_a as scoreA, e.score_b as scoreB, e.entered_at as enteredAt
       from game_entries e
       join games g on g.id = e.game_id
       where g.created_at >= ?
       order by e.entered_at`,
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

  const readers: Record<Table, (user: User) => unknown> = {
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
    buddyRequests: (user) =>
      q.buddyRequestsForUser.all(user.id, user.id, Date.now() - HISTORY_MS).map((r) => ({
        id: r.id,
        courtId: r.courtId,
        sport: r.sport,
        from: { id: r.fromId, name: r.fromName },
        to: { id: r.toId, name: r.toName },
        createdAt: r.createdAt,
        expiresAt: r.expiresAt,
        ...(r.answerKind === 'accepted'
          ? { answer: { kind: 'accepted', at: r.answerAt, gameId: r.gameId } }
          : r.answerKind === 'declined'
            ? { answer: { kind: 'declined', at: r.answerAt } }
            : {}),
      })),
    games: () => {
      const since = Date.now() - HISTORY_MS;
      const entriesByGame = new Map<string, { by: string; score: [number, number]; at: number }[]>();
      for (const e of q.gameEntriesSince.all(since)) {
        const list = entriesByGame.get(e.gameId as string) ?? [];
        list.push({ by: e.userId as string, score: [e.scoreA as number, e.scoreB as number], at: e.enteredAt as number });
        entriesByGame.set(e.gameId as string, list);
      }
      return q.games.all(since).map((g) => ({
        id: g.id,
        courtId: g.courtId,
        sport: g.sport,
        players: [
          { id: g.playerAId, name: g.playerAName },
          { id: g.playerBId, name: g.playerBName },
        ],
        createdAt: g.createdAt,
        bestOf: g.bestOf,
        ...(g.requestId ? { requestId: g.requestId } : {}),
        ...(g.deciderOf ? { deciderOf: g.deciderOf } : {}),
        ...(g.deciderId ? { deciderId: g.deciderId } : {}),
        result:
          g.resultKind === 'friendly'
            ? { kind: 'friendly', at: g.friendlyAt }
            : g.resultKind === 'ranked'
              ? { kind: 'ranked', entries: entriesByGame.get(g.id as string) ?? [] }
              : { kind: 'open' },
      }));
    },
  };

  // ----- realtime -----
  const sockets = new Set<WebSocket>();
  /** A phone, a tablet and a browser tab or two: more open sockets than this for one account is abuse. */
  const MAX_SOCKETS_PER_USER = 5;
  const socketsByUser = new Map<string, Set<WebSocket>>();
  const broadcast = (...tables: Table[]) => {
    const msg = JSON.stringify({ type: 'changed', tables });
    for (const ws of sockets) if (ws.readyState === ws.OPEN) ws.send(msg);
  };

  const userFor = (token: string | undefined): User | undefined => {
    if (!token) return undefined;
    const h = hash(token);
    // Email sessions first; anonymous accounts keep their single token on the user row.
    const session = q.userBySession.get(h) as (User & { usedAt: number }) | undefined;
    if (!session) return q.userByToken.get(h) as User | undefined;
    const now = Date.now();
    if (now - session.usedAt > sessionIdleMs) {
      q.deleteSession.run(h);
      return undefined;
    }
    // Written at most once per interval, not on every request.
    if (now - session.usedAt > SESSION_TOUCH_MS) q.touchSession.run(now, h);
    return { id: session.id, name: session.name };
  };

  /** A new session for this phone; returns the token (only its hash is stored). */
  const newSession = (userId: string) => {
    const token = randomBytes(32).toString('hex');
    const now = Date.now();
    // A log-in is a good moment to clear out sessions nobody uses any more.
    q.deleteIdleSessions.run(now - sessionIdleMs);
    q.insertSession.run(hash(token), userId, now);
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

  async function logIn(body: Record<string, unknown>, ip: string) {
    const email = normaliseEmail(body.email);
    if (email && (failedLoginsFromIp.full(`${email}|${ip}`) || failedLoginsForEmail.full(email))) {
      throw new HttpError(429, 'Too many requests, try again later');
    }
    const row = email ? (q.userByEmail.get(email) as { id: string; password_hash: string | null } | undefined) : undefined;
    const password = typeof body.password === 'string' ? body.password.slice(0, 200) : '';
    // Always run scrypt, so a wrong email takes as long as a wrong password.
    const ok = await verifyPassword(password, row?.password_hash ?? DUMMY_HASH);
    if (!row || !row.password_hash || !ok) {
      if (email) {
        failedLoginsFromIp.take(`${email}|${ip}`);
        failedLoginsForEmail.take(email);
      }
      throw new HttpError(401, 'Email or password is wrong');
    }
    return { user: q.profile.get(row.id), token: newSession(row.id) };
  }

  function needCourt(id: unknown) {
    const court = typeof id === 'string' ? q.court.get(id) : undefined;
    if (!court) throw new HttpError(404, 'Unknown court; send it to POST /courts first');
    return court as { id: string; sport: string; name: string | null; lat: number; lon: number };
  }

  // ----- routes -----
  type Ctx = { user: User; token: string; body: Record<string, unknown>; params: string[]; url: URL; ip: string };
  type Handler = (ctx: Ctx) => unknown;
  const routes: { method: string; pattern: RegExp; handler: Handler; maxBody?: number }[] = [];
  const route = (method: string, path: string, handler: Handler, maxBody?: number) =>
    routes.push({ method, pattern: new RegExp(`^${path.replace(/:\w+/g, '([^/]+)')}$`), handler, maxBody });

  route('GET', '/me', ({ user }) => q.profile.get(user.id));

  route('POST', '/auth/logout', ({ token }) => {
    q.deleteSession.run(hash(token));
    return { ok: true };
  });

  /**
   * Deletes the account and everything that belongs to it: memberships, check-ins, matches it hosts,
   * votes, photos, push tokens, sessions, buddy requests, and games (for both players, since a game
   * names both). Email accounts confirm with their password. Not reversible.
   */
  route('POST', '/me/delete', async ({ user, body }) => {
    const row = q.passwordHash.get(user.id) as { password_hash: string | null } | undefined;
    if (row?.password_hash) {
      limitDeleteAttempts(user.id);
      const password = typeof body.password === 'string' ? body.password.slice(0, 200) : '';
      if (!(await verifyPassword(password, row.password_hash))) throw new HttpError(403, 'Password is wrong');
    }
    const photos = q.photosByUser.all(user.id) as { id: string; mime: string }[];
    // The rows of every other table go with the user (on delete cascade).
    q.deleteUser.run(user.id);
    for (const photo of photos) rmSync(photoFile(photo.id, photo.mime), { force: true });
    for (const ws of socketsByUser.get(user.id) ?? []) ws.close(4001, 'account deleted');
    broadcast(...TABLES);
    return { ok: true };
  });

  route('POST', '/me/home', ({ user, body }) => {
    q.setHome.run(needCourt(body.courtId).id, str(body.district, 'district', 40), user.id);
    return q.profile.get(user.id);
  });

  route('POST', '/me/name', ({ user, body }) => {
    const name = str(body.name, 'name', 30);
    q.rename.run(name, user.id);
    // Every table whose rows carry a name.
    broadcast('checkIns', 'matches', 'photos', 'buddyRequests', 'games');
    return { id: user.id, name };
  });

  /** Your avatar colour (Change my info). One of the app's palette names. */
  route('POST', '/me/avatar', ({ user, body }) => {
    if (typeof body.color !== 'string' || !AVATAR_COLORS.includes(body.color)) throw bad('Unknown avatar colour');
    q.setAvatar.run(body.color, user.id);
    return { ok: true };
  });

  route('GET', '/state', ({ user, url }) => {
    // Each table once, however often the query names it.
    const wanted = new Set((url.searchParams.get('tables') ?? TABLES.join(',')).split(','));
    const out: Record<string, unknown> = {};
    for (const t of wanted) {
      if (!(TABLES as readonly string[]).includes(t)) throw bad(`Unknown table ${t}`);
      out[t] = readers[t as Table](user);
    }
    return out;
  });

  route('POST', '/courts', ({ user, body }) => {
    const id = str(body.id, 'id', 80);
    if (typeof body.sport !== 'string' || !SPORTS.has(body.sport)) throw bad('Unknown sport');
    if (!isNum(body.lat) || !isNum(body.lon) || Math.abs(body.lat) > 90 || Math.abs(body.lon) > 180) throw bad('lat/lon required');
    const name = typeof body.name === 'string' && body.name.trim() ? str(body.name, 'name', 120) : null;
    // A court from the map data sits where the map data says, whatever the client sends. Otherwise a
    // client could register a real court's id somewhere else and nobody could check in there.
    const known = courtsCache.find(id);
    if (known && SPORTS.has(known.sport)) {
      q.upsertKnownCourt.run(id, known.sport, known.name?.slice(0, 120) ?? name, known.lat, known.lon, Date.now());
      return { ok: true };
    }
    if (q.court.get(id)) return { ok: true };
    limitNewCourts(user.id);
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
    limitCheckIns(user.id);
    // The position is only used here and never stored. The court's place comes from the map data when it has one.
    const at = courtsCache.find(court.id) ?? court;
    const distance = isNum(body.lat) && isNum(body.lon) ? distanceM(body.lat, body.lon, at.lat, at.lon) : null;
    const verified = distance != null && distance <= CHECK_IN_RADIUS_M;
    const now = Date.now();
    const id = randomUUID();
    tx(db, () => {
      q.endCheckIns.run(now, user.id, now);
      q.insertCheckIn.run(id, court.id, user.id, now, now + minutes * 60000, verified ? 1 : 0);
    });
    broadcast('checkIns');
    if (verified && limitCheckInPush.take(`${user.id}|${court.id}`)) notifyMembers(court, user);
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
    limitMatches(user.id);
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

  type BuddyRequestRow = {
    id: string;
    court_id: string;
    sport: string;
    from_user_id: string;
    to_user_id: string;
    created_at: number;
    expires_at: number;
    answer_kind: string | null;
    answer_at: number | null;
    game_id: string | null;
  };
  type GameRow = {
    id: string;
    court_id: string;
    sport: string;
    player_a_id: string;
    player_b_id: string;
    created_at: number;
    best_of: 1 | 3;
    request_id: string | null;
    decider_of: string | null;
    decider_id: string | null;
    result_kind: 'open' | 'friendly' | 'ranked';
    friendly_at: number | null;
  };
  type GameEntryRow = { user_id: string; score_a: number; score_b: number; entered_at: number };

  function needGameForPlayer(gameId: string, userId: string): GameRow {
    const game = q.game.get(gameId) as GameRow | undefined;
    if (!game) throw new HttpError(404, 'Unknown game');
    if (game.player_a_id !== userId && game.player_b_id !== userId) throw new HttpError(403, 'Not a player in this game');
    return game;
  }

  function gameSummary(game: GameRow, now: number) {
    const entries = q.gameEntriesFor.all(game.id) as GameEntryRow[];
    const same = entries.length === 2 && entries[0].score_a === entries[1].score_a && entries[0].score_b === entries[1].score_b;
    const confirmed = !game.decider_id && game.result_kind === 'ranked' && same;
    const unansweredExpired = game.result_kind === 'ranked' && entries.length === 1 && now >= entries[0].entered_at + ANSWER_WINDOW_MS;
    const disputedExpired = game.result_kind === 'ranked' && entries.length === 2 && !same && now >= entries[1].entered_at + ANSWER_WINDOW_MS;
    const disputed = !game.decider_id && game.result_kind === 'ranked' && entries.length === 2 && !same && !disputedExpired;
    const canEnter = !game.decider_id && game.result_kind !== 'friendly' && !confirmed && !unansweredExpired && !disputedExpired;
    return { confirmed, disputed, canEnter };
  }

  route('POST', '/buddy-requests', ({ user, body }) => {
    const court = needCourt(body.courtId);
    const toUserId = str(body.toUserId, 'toUserId', 80);
    if (toUserId === user.id) throw bad('Cannot request yourself');
    if (!q.userById.get(toUserId)) throw new HttpError(404, 'Unknown user');
    const id = typeof body.id === 'string' && body.id.trim() ? str(body.id, 'id', 80) : randomUUID();
    const now = Date.now();

    const result = tx(db, () => {
      const existingById = q.buddyRequest.get(id) as BuddyRequestRow | undefined;
      if (existingById) {
        if (existingById.from_user_id !== user.id && existingById.to_user_id !== user.id) {
          throw new HttpError(409, 'Request id already exists');
        }
        return { id: existingById.id, createdAt: existingById.created_at, expiresAt: existingById.expires_at, reused: true };
      }
      const existing = q.pendingRequestBetween.get(court.id, now, user.id, toUserId, toUserId, user.id) as BuddyRequestRow | undefined;
      if (existing) {
        return { id: existing.id, createdAt: existing.created_at, expiresAt: existing.expires_at, reused: true };
      }
      limitBuddyRequests(user.id);
      const expiresAt = now + REQUEST_SECONDS * 1000;
      q.insertBuddyRequest.run(id, court.id, court.sport, user.id, toUserId, now, expiresAt);
      return { id, createdAt: now, expiresAt, reused: false };
    });
    if (!result.reused) broadcast('buddyRequests');
    return result;
  });

  route('POST', '/buddy-requests/:id/accept', ({ user, body, params }) => {
    const now = Date.now();
    const requestedGameId = typeof body.gameId === 'string' && body.gameId.trim() ? str(body.gameId, 'gameId', 80) : randomUUID();
    const out = tx(db, () => {
      const reqRow = q.buddyRequest.get(params[0]) as BuddyRequestRow | undefined;
      if (!reqRow) throw new HttpError(404, 'Unknown request');
      if (reqRow.from_user_id !== user.id && reqRow.to_user_id !== user.id) throw new HttpError(403, 'Not part of this request');
      if (reqRow.answer_kind === 'accepted' && reqRow.game_id) {
        return { ok: true, gameId: reqRow.game_id, answerAt: reqRow.answer_at, changed: false };
      }
      // Only the person who was asked can say yes; otherwise anyone could start a game with anyone.
      if (reqRow.to_user_id !== user.id) throw new HttpError(403, 'Only the person you asked can accept');
      if (reqRow.answer_kind === 'declined') throw new HttpError(409, 'already-answered');
      if (now >= reqRow.expires_at) throw new HttpError(409, 'expired');

      q.insertGame.run(
        requestedGameId,
        reqRow.court_id,
        reqRow.sport,
        reqRow.to_user_id,
        reqRow.from_user_id,
        now,
        3,
        reqRow.id,
        null,
        'open',
      );
      q.answerBuddyRequest.run('accepted', now, requestedGameId, reqRow.id);
      return { ok: true, gameId: requestedGameId, answerAt: now, changed: true };
    });
    if (out.changed) broadcast('buddyRequests', 'games');
    return { ok: true, gameId: out.gameId, answerAt: out.answerAt };
  });

  route('POST', '/buddy-requests/:id/decline', ({ user, params }) => {
    const now = Date.now();
    const out = tx(db, () => {
      const reqRow = q.buddyRequest.get(params[0]) as BuddyRequestRow | undefined;
      if (!reqRow) throw new HttpError(404, 'Unknown request');
      if (reqRow.from_user_id !== user.id && reqRow.to_user_id !== user.id) throw new HttpError(403, 'Not part of this request');
      if (reqRow.answer_kind === 'declined') return { answerAt: reqRow.answer_at, changed: false };
      if (reqRow.answer_kind === 'accepted') throw new HttpError(409, 'already-answered');
      if (now >= reqRow.expires_at) throw new HttpError(409, 'expired');
      q.answerBuddyRequest.run('declined', now, null, reqRow.id);
      return { answerAt: now, changed: true };
    });
    if (out.changed) broadcast('buddyRequests');
    return { ok: true, answerAt: out.answerAt };
  });

  route('POST', '/games/:id/score', ({ user, body, params }) => {
    const now = Date.now();
    tx(db, () => {
      const game = needGameForPlayer(params[0], user.id);
      if (!isCompleteScore(body.score, game.sport, game.best_of)) throw bad('invalid-score');
      if (!gameSummary(game, now).canEnter) throw new HttpError(409, 'closed');
      q.setGameResultKind.run('ranked', null, game.id);
      q.upsertGameEntry.run(game.id, user.id, body.score[0], body.score[1], now);
    });
    broadcast('games');
    return { ok: true };
  });

  // "Cancel game" on Game on: the game never happened. Only a player, and only before anyone entered a result.
  route('POST', '/games/:id/cancel', ({ user, params }) => {
    const changed = tx(db, () => {
      const game = q.game.get(params[0]) as GameRow | undefined;
      if (!game) return false; // Already gone: cancelling twice is fine.
      if (game.player_a_id !== user.id && game.player_b_id !== user.id) throw new HttpError(403, 'Not your game');
      const entries = q.gameEntriesFor.all(game.id) as GameEntryRow[];
      if (game.result_kind !== 'open' || entries.length > 0 || game.decider_of || game.decider_id) {
        throw new HttpError(409, 'has-result');
      }
      q.unlinkCancelledGame.run(game.id);
      q.deleteGame.run(game.id);
      return true;
    });
    if (changed) broadcast('games', 'buddyRequests');
    return { ok: true };
  });

  route('POST', '/games/:id/friendly', ({ user, params }) => {
    const now = Date.now();
    const changed = tx(db, () => {
      const game = needGameForPlayer(params[0], user.id);
      if (game.result_kind === 'friendly') return false;
      if (!gameSummary(game, now).canEnter) throw new HttpError(409, 'closed');
      q.setGameResultKind.run('friendly', now, game.id);
      q.deleteGameEntries.run(game.id);
      return true;
    });
    if (changed) broadcast('games');
    return { ok: true };
  });

  route('POST', '/games/:id/decider', ({ user, body, params }) => {
    const now = Date.now();
    const requestedDeciderId =
      typeof body.deciderId === 'string' && body.deciderId.trim() ? str(body.deciderId, 'deciderId', 80) : randomUUID();
    const out = tx(db, () => {
      const game = needGameForPlayer(params[0], user.id);
      if (game.decider_id) return { gameId: game.decider_id, changed: false };
      if (!gameSummary(game, now).disputed) throw new HttpError(409, 'not-disputed');
      q.insertGame.run(
        requestedDeciderId,
        game.court_id,
        game.sport,
        game.player_a_id,
        game.player_b_id,
        now,
        1,
        null,
        game.id,
        'open',
      );
      q.setGameDeciderId.run(requestedDeciderId, game.id);
      return { gameId: requestedDeciderId, changed: true };
    });
    if (out.changed) broadcast('games');
    return { ok: true, gameId: out.gameId };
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
    // A handful of devices per account; older tokens go.
    q.trimPushTokens.run(user.id, user.id, MAX_PUSH_TOKENS_PER_USER);
    return { ok: true };
  });

  /** Members add photos of their court. Body: { data: base64 JPEG/PNG }. */
  route(
    'POST',
    '/courts/:id/photos',
    ({ user, body, params, ip }) => {
      const court = needCourt(params[0]);
      if (!q.isMember.get(court.id, user.id)) throw new HttpError(403, 'Join this court to add photos');
      if (typeof body.data !== 'string') throw bad('data (base64 image) required');
      const buf = Buffer.from(body.data, 'base64');
      if (buf.length > MAX_PHOTO_BYTES) throw new HttpError(413, 'Photo too large (max 2 MB)');
      const mime = imageType(buf);
      if (!mime) throw bad('Only JPEG or PNG photos');
      if ((q.photoCountForCourt.get(court.id) as { n: number }).n >= MAX_PHOTOS_PER_COURT) {
        throw new HttpError(409, 'This court has enough photos');
      }
      // The photos share a disk with the database: stop before it fills up.
      if ((q.photoBytesTotal.get() as { n: number }).n + buf.length > maxPhotoBytesTotal) {
        throw new HttpError(507, 'Photo storage is full');
      }
      limitPhotos(user.id);
      limitPhotosPerIp(ip);
      const id = randomUUID();
      const file = photoFile(id, mime);
      writeFileSync(file, buf);
      try {
        q.insertPhoto.run(id, court.id, user.id, mime, buf.length, Date.now());
      } catch (e) {
        // No row, no file: nothing would ever delete it.
        rmSync(file, { force: true });
        throw e;
      }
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
      // Part of an answer already went out (a failure mid-response): all that is left is to drop the connection.
      if (res.headersSent) return void res.destroy();
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
      if (opts.log) console.log(`${req.method} ${req.url?.split('?')[0]} ${status} ${Date.now() - started}ms`);
    };
    try {
      if (req.method === 'OPTIONS') return send(204, null);
      const url = new URL(req.url ?? '/', 'http://localhost');
      if (req.method === 'GET' && url.pathname === '/health') return send(200, { ok: true });

      // The court list is public: the map shows courts before (and without) signing in.
      // The answer comes from the cache instantly; a refresh runs in the background if due.
      if (req.method === 'GET' && url.pathname === '/courts') {
        courtsCache.refreshIfNeeded();
        return send(200, courtsCache.current());
      }

      // Photo files are public by their unguessable id, so <Image> can load them without headers.
      const photoMatch = req.method === 'GET' ? /^\/photos\/([0-9a-f-]{36})$/.exec(url.pathname) : null;
      if (photoMatch) {
        const photo = q.photo.get(photoMatch[1]) as { id: string; mime: string } | undefined;
        if (!photo) throw new HttpError(404, 'Unknown photo');
        let data: Buffer;
        try {
          // Read before any header goes out, so a missing file is a clean 404.
          data = readFileSync(photoFile(photo.id, photo.mime));
        } catch {
          throw new HttpError(404, 'Unknown photo');
        }
        res.writeHead(200, {
          'Content-Type': photo.mime,
          // A day, not a year: a removed photo should not live on in caches for long.
          'Cache-Control': 'public, max-age=86400',
          // The bytes came from a user: browsers must treat them as this image type and nothing else.
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "default-src 'none'; sandbox",
        });
        res.end(data);
        if (opts.log) console.log(`GET /photos/… 200 ${Date.now() - started}ms`);
        return;
      }

      if (req.method === 'POST' && url.pathname === '/auth/anonymous') {
        if (!opts.anonymousAccounts) throw new HttpError(404, 'Anonymous accounts are switched off; sign up with an email');
        limitSignups(clientIp(req));
        const token = randomBytes(32).toString('hex');
        const id = randomUUID();
        const name = `Player ${id.slice(0, 4).toUpperCase()}`;
        q.insertUser.run(id, hash(token), name, Date.now());
        return send(201, { user: { id, name }, token });
      }

      if (req.method === 'POST' && url.pathname === '/auth/signup') {
        limitEmailSignups(clientIp(req));
        return send(201, await signUp(await readJson(req, 4096)));
      }
      if (req.method === 'POST' && url.pathname === '/auth/login') {
        limitLogins(clientIp(req));
        return send(200, await logIn(await readJson(req, 4096), clientIp(req)));
      }

      const token = req.headers.authorization?.replace(/^Bearer /, '') ?? '';
      const user = userFor(token);
      if (!user) throw new HttpError(401, 'Log in first');
      const r = routes.find((x) => x.method === req.method && x.pattern.test(url.pathname));
      if (!r) throw new HttpError(404, 'Not found');
      const params = (url.pathname.match(r.pattern) ?? []).slice(1).map((p) => {
        try {
          return decodeURIComponent(p);
        } catch {
          throw bad('Malformed URL');
        }
      });
      if (req.method !== 'GET') limitWrites(user.id);
      const body = req.method === 'GET' || req.method === 'DELETE' ? {} : await readJson(req, r.maxBody);
      return send(200, await r.handler({ user, token, body, params, url, ip: clientIp(req) }));
    } catch (e) {
      if (e instanceof HttpError) return send(e.status, { error: e.message });
      // SQLite CHECK / FK failures are client errors too.
      if (e instanceof Error && /constraint/i.test(e.message)) return send(400, { error: 'Invalid data' });
      console.error(e);
      return send(500, { error: 'Server error' });
    }
  }

  const server: Server = createServer((req, res) => void handle(req, res));
  // The app only listens on this socket, so anything bigger than a small frame is refused.
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  /** Sockets that answered the last protocol ping (see the heartbeat below). */
  const alive = new Set<WebSocket>();
  const refuseUpgrade = (socket: Duplex, status: string) => {
    // end() flushes the answer before closing; destroy() could cut it off.
    socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
  };
  server.on('upgrade', (req, socket, head) => {
    // A reset connection must not take the process down.
    socket.on('error', () => socket.destroy());
    let user: User | undefined;
    try {
      // new URL throws on paths like "//": an uncaught throw here would end the process.
      const url = new URL(req.url ?? '/', 'http://localhost');
      if (url.pathname === '/realtime') user = userFor(url.searchParams.get('token') ?? undefined);
    } catch {
      // Refused below.
    }
    if (!user) return refuseUpgrade(socket, '401 Unauthorized');
    const userId = user.id;
    if ((socketsByUser.get(userId)?.size ?? 0) >= MAX_SOCKETS_PER_USER) return refuseUpgrade(socket, '429 Too Many Requests');
    wss.handleUpgrade(req, socket, head, (ws) => {
      const mine = socketsByUser.get(userId) ?? new Set<WebSocket>();
      mine.add(ws);
      socketsByUser.set(userId, mine);
      sockets.add(ws);
      alive.add(ws);
      // ws emits 'error' on a bad or oversized frame; without a listener that is an uncaught exception.
      ws.on('error', () => ws.terminate());
      ws.on('pong', () => alive.add(ws));
      ws.on('close', () => {
        sockets.delete(ws);
        alive.delete(ws);
        mine.delete(ws);
        if (mine.size === 0 && socketsByUser.get(userId) === mine) socketsByUser.delete(userId);
      });
      ws.send(JSON.stringify({ type: 'hello' }));
    });
  });
  /**
   * Every 25 s: a protocol ping keeps the connection open through NATs, and a
   * {"type":"ping"} message lets the app see the connection is alive (it can't
   * see protocol pings). A phone that switched networks can leave a dead socket
   * without a close event: the app reconnects after a minute without messages,
   * and here a socket that didn't answer the last ping is closed.
   */
  const ping = setInterval(() => {
    const msg = JSON.stringify({ type: 'ping' });
    for (const ws of sockets) {
      if (!alive.has(ws)) {
        ws.terminate();
        continue;
      }
      alive.delete(ws);
      ws.ping();
      if (ws.readyState === ws.OPEN) ws.send(msg);
    }
  }, 25000);
  server.on('close', () => {
    clearInterval(ping);
    sockets.forEach((ws) => ws.terminate());
  });

  return server;
}
