/**
 * Talks to our backend (server/: Node + SQLite on a laptop). Knows nothing about
 * React or the store; store.ts calls these and keeps the UI state.
 * The server returns rows already shaped like the app's types.
 */
import { AppState } from 'react-native';

import type { CheckIn, CourtPhoto, Match, Membership, NewMatch, Topic, User, Vote } from '@/features/community/types';
import type { Court, Sport } from '@/features/courts/osm';
import { isDistrictId, type DistrictId } from '@/features/districts/districts';
import type { RequestAnswer } from '@/features/games/requests';
import type { Game, Score } from '@/features/games/results';
import type { LatLon } from '@/features/location/use-location';
import { AVATAR_COLOR_IDS, type AvatarColorId } from '@/features/profile/profile';
import { api, apiEnabled, ApiError, photoUrl, realtimeUrl, session } from '@/lib/api';

export const backendEnabled = apiEnabled;

// ---------- auth ----------
// Email accounts (POST /auth/signup, /auth/login). The app no longer makes
// anonymous accounts: without a saved session token you are a guest, who sees
// the courts but no community data (every other route needs the token).

/** Your account as the server returns it. `homeCourtId` and `district` stay null until you pick a home spot. */
export type ServerAccount = {
  id: string;
  name: string;
  email: string;
  homeCourtId: string | null;
  district: DistrictId | null;
  avatarColor: AvatarColorId | null;
};

/** The server keeps the district as text; anything that isn't one of ours counts as none. */
function districtFrom(value: unknown): DistrictId | null {
  let id = NaN;
  if (typeof value === 'number') id = value;
  if (typeof value === 'string' && value.trim() !== '') id = Number(value);
  return isDistrictId(id) ? id : null;
}

/** Checks the server's user once, here. Null for an account without an email: an old anonymous one. */
function parseAccount(raw: unknown): ServerAccount | null {
  if (typeof raw !== 'object' || raw === null) throw new Error('The server sent no account');
  const v = raw as Record<string, unknown>;
  if (typeof v.id !== 'string' || typeof v.name !== 'string') throw new Error('The server sent an account without id or name');
  if (typeof v.email !== 'string') return null;
  return {
    id: v.id,
    name: v.name,
    email: v.email,
    homeCourtId: typeof v.homeCourtId === 'string' ? v.homeCourtId : null,
    district: districtFrom(v.district),
    avatarColor: (AVATAR_COLOR_IDS as readonly unknown[]).includes(v.avatarColor) ? (v.avatarColor as AvatarColorId) : null,
  };
}

/** Sign-up and log-in answer { user, token }: keeps the token on this phone and returns the account. */
function startSession(response: { user?: unknown; token?: unknown }): ServerAccount {
  const account = parseAccount(response.user);
  if (!account || typeof response.token !== 'string' || response.token === '') throw new Error('The server sent no session');
  session.set(response.token);
  return account;
}

export function hasSession(): boolean {
  return session.get() !== null;
}

/**
 * The account behind the saved session token, or null (stay a guest) when
 * there is none or the server no longer knows it.
 */
export async function restoreAccount(): Promise<ServerAccount | null> {
  if (!hasSession()) return null;
  let account: ServerAccount | null;
  try {
    account = parseAccount(await api<unknown>('GET', '/me'));
  } catch (e) {
    // The session ended on the server (logged out elsewhere, or its database was reset).
    if (!(e instanceof ApiError && e.status === 401)) throw e;
    account = null;
  }
  // Null here also covers a token of the anonymous account older versions made: it's dropped, not reused.
  if (!account) session.set(null);
  return account;
}

/** The caller checked the input with features/auth/validation.ts; the server checks it again (400 with a message). */
export async function signUp({ name, email, password }: { name: string; email: string; password: string }): Promise<ServerAccount> {
  return startSession(await api<{ user?: unknown; token?: unknown }>('POST', '/auth/signup', { name, email, password }));
}

export async function logIn(email: string, password: string): Promise<ServerAccount> {
  return startSession(await api<{ user?: unknown; token?: unknown }>('POST', '/auth/login', { email, password }));
}

/** Ends the session on the server. This phone forgets the token even when that fails. */
/**
 * Deletes the account and everything in it on the server (see POST /me/delete in server/src/app.ts).
 * The server checks the password; afterwards this phone forgets the session.
 */
export async function deleteAccount(password: string) {
  await api('POST', '/me/delete', { password });
  session.set(null);
}

export async function logOut() {
  const token = session.get();
  if (!token) return;
  try {
    await api('POST', '/auth/logout');
  } finally {
    // Unless a new log-in already replaced it while the request was out.
    if (session.get() === token) session.set(null);
  }
}

/**
 * Your home spot and district team, kept with your account so the next log-in
 * skips onboarding. The server stores the district as text (districtFrom reads it back).
 */
export async function saveHome(court: Court, district: DistrictId): Promise<void> {
  await ensureCourt(court);
  await api('POST', '/me/home', { courtId: court.id, district: String(district) });
}

/** Your avatar colour, so it follows the account to another phone. */
export async function saveAvatar(color: AvatarColorId) {
  await api('POST', '/me/avatar', { color });
}

export async function rename(name: string) {
  await api('POST', '/me/name', { name });
}

// ---------- reads ----------

export type ServerBuddyRequest = {
  id: string;
  courtId: string;
  sport: Sport;
  from: User;
  to: User;
  createdAt: number;
  expiresAt: number;
  answer?: RequestAnswer;
};

export type Table = 'members' | 'checkIns' | 'matches' | 'votes' | 'photos' | 'buddyRequests' | 'games';
const ALL: Table[] = ['members', 'checkIns', 'matches', 'votes', 'photos', 'buddyRequests', 'games'];

async function load<K extends Table>(table: K) {
  const state = await api<Record<Table, unknown>>('GET', `/state?tables=${table}`);
  const rows = state[table];
  if (!Array.isArray(rows)) throw new Error(`The server sent no ${table}`);
  return rows;
}

export const loadMembers = async () => (await load('members')) as Membership[];
export const loadCheckIns = async () => (await load('checkIns')) as CheckIn[];
export const loadMatches = async () => (await load('matches')) as Match[];
export const loadVotes = async () => (await load('votes')) as Vote[];
export const loadBuddyRequests = async () => (await load('buddyRequests')) as ServerBuddyRequest[];
export const loadGames = async () => (await load('games')) as Game[];

export const loadPhotos = async () =>
  ((await load('photos')) as Omit<CourtPhoto, 'uri'>[]).map((p) => ({ ...p, uri: photoUrl(p.id) }));

/**
 * Calls onChange(table) whenever someone changes a table. Reconnects with
 * backoff (phones sleep, Wi-Fi drops); after a reconnect every table is
 * reloaded, because changes may have been missed in between.
 */
export async function subscribe(onChange: (table: Table) => void): Promise<() => void> {
  let ws: WebSocket | null = null;
  let closed = false;
  let retries = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastMessageAt = Date.now();

  const connect = () => {
    const socket = new WebSocket(realtimeUrl());
    ws = socket;
    lastMessageAt = Date.now();
    socket.onopen = () => {
      if (retries > 0) ALL.forEach((table) => onChange(table));
      retries = 0;
    };
    socket.onmessage = (e) => {
      lastMessageAt = Date.now();
      try {
        const msg = JSON.parse(String(e.data)) as { type: string; tables?: Table[] };
        if (msg.type === 'changed') msg.tables?.forEach((table) => onChange(table));
      } catch {
        // ignore malformed messages
      }
    };
    socket.onclose = () => {
      // An old socket we replaced (see `reconnect`) closing late isn't news.
      if (closed || ws !== socket) return;
      retries++;
      timer = setTimeout(connect, Math.min(30000, 1000 * 2 ** Math.min(retries, 5)));
    };
  };

  /** Drop the current socket and open a new one; reopening reloads every table. */
  const reconnect = () => {
    if (closed) return;
    clearTimeout(timer);
    const old = ws;
    ws = null;
    old?.close();
    retries = Math.max(retries, 1);
    connect();
  };

  // The server sends {"type":"ping"} every 25 s. After a network switch Android can keep a dead
  // socket that never fires onclose; without this, live updates silently stopped until a restart.
  const watchdog = setInterval(() => {
    if (Date.now() - lastMessageAt > STALE_SOCKET_MS) reconnect();
  }, 10000);
  // Back from the background: the socket may have died while the phone slept.
  const appState = AppState.addEventListener('change', (state) => {
    if (state === 'active' && Date.now() - lastMessageAt > FOREGROUND_RECHECK_MS) reconnect();
  });

  connect();

  return () => {
    closed = true;
    clearTimeout(timer);
    clearInterval(watchdog);
    appState.remove();
    ws?.close();
  };
}

/** Longer than two server pings (25 s apart): no message for this long means the socket is dead. */
const STALE_SOCKET_MS = 60000;
/** Coming back to the app after this long without a message: reconnect at once instead of waiting. */
const FOREGROUND_RECHECK_MS = 30000;

// ---------- writes ----------

/** Courts come from OSM; the server gets a copy the first time someone uses one. */
export async function ensureCourt(court: Court) {
  await api('POST', '/courts', { id: court.id, sport: court.sport, name: court.name ?? null, lat: court.lat, lon: court.lon });
}

export async function join(courtId: string) {
  await api('POST', `/courts/${encodeURIComponent(courtId)}/members`);
}

export async function leave(courtId: string, _userId: string) {
  await api('DELETE', `/courts/${encodeURIComponent(courtId)}/members`);
}

/** The server decides whether the check-in is verified (within 150 m); the position isn't stored. */
export async function checkIn(courtId: string, minutes: number, position: LatLon | null) {
  await api('POST', '/check-ins', { courtId, minutes, lat: position?.lat, lon: position?.lon });
}

export async function checkOut() {
  await api('POST', '/check-out');
}

export async function createMatch(input: NewMatch) {
  await api('POST', '/matches', input);
}

export async function joinMatch(matchId: string) {
  await api('POST', `/matches/${encodeURIComponent(matchId)}/players`);
}

/** Leaving as the host cancels the match (the server knows who the host is). */
export async function leaveMatch(matchId: string, _userId: string, _isHost: boolean) {
  await api('DELETE', `/matches/${encodeURIComponent(matchId)}/players`);
}

/** value null takes your vote back. */
export async function vote(courtId: string, topic: Topic, value: string | null, _userId: string) {
  await api('PUT', '/votes', { courtId, topic, value });
}

/** Members only; the server checks it's a real JPEG/PNG under 2 MB. */
export async function addPhoto(courtId: string, base64: string) {
  await api('POST', `/courts/${encodeURIComponent(courtId)}/photos`, { data: base64 });
}

export async function removePhoto(photoId: string) {
  await api('DELETE', `/photos/${encodeURIComponent(photoId)}`);
}

export async function registerPushToken(token: string) {
  await api('POST', '/push-tokens', { token });
}

export async function createBuddyRequest(input: { id: string; courtId: string; toUserId: string }) {
  return await api<{ id: string; createdAt: number; expiresAt: number; reused: boolean }>('POST', '/buddy-requests', input);
}

export async function acceptBuddyRequest(requestId: string, gameId: string) {
  return await api<{ ok: true; gameId: string; answerAt: number }>(
    'POST',
    `/buddy-requests/${encodeURIComponent(requestId)}/accept`,
    { gameId },
  );
}

export async function declineBuddyRequest(requestId: string) {
  return await api<{ ok: true; answerAt: number }>('POST', `/buddy-requests/${encodeURIComponent(requestId)}/decline`);
}

export async function submitGameScore(gameId: string, score: Score) {
  await api('POST', `/games/${encodeURIComponent(gameId)}/score`, { score });
}

/** "Cancel game": deletes a game nobody has entered a result for yet. */
export async function cancelGame(gameId: string) {
  await api('POST', `/games/${encodeURIComponent(gameId)}/cancel`);
}

export async function markGameFriendly(gameId: string) {
  await api('POST', `/games/${encodeURIComponent(gameId)}/friendly`);
}

export async function createDecider(gameId: string, deciderId: string) {
  return await api<{ ok: true; gameId: string }>('POST', `/games/${encodeURIComponent(gameId)}/decider`, { deciderId });
}
