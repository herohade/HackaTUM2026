/**
 * Talks to our backend (server/: Node + SQLite on a laptop). Knows nothing about
 * React or the store; store.ts calls these and keeps the UI state.
 * The server returns rows already shaped like the app's types.
 */
import type { CheckIn, CourtPhoto, Match, Membership, NewMatch, Topic, User, Vote } from '@/features/community/types';
import type { Court } from '@/features/courts/osm';
import type { LatLon } from '@/features/location/use-location';
import { api, apiEnabled, ApiError, photoUrl, realtimeUrl, session } from '@/lib/api';

export const backendEnabled = apiEnabled;

// ---------- auth ----------

/** Signs in with the saved anonymous account, or creates one. */
export async function signIn(): Promise<User> {
  if (session.get()) {
    try {
      return await api<User>('GET', '/me');
    } catch (e) {
      // The server forgot us (e.g. its database was reset): start a new account.
      if (!(e instanceof ApiError && e.status === 401)) throw e;
    }
  }
  const { user, token } = await api<{ user: User; token: string }>('POST', '/auth/anonymous');
  session.set(token);
  return user;
}

export async function rename(name: string) {
  await api('POST', '/me/name', { name });
}

// ---------- reads ----------

export type Table = 'members' | 'checkIns' | 'matches' | 'votes' | 'photos';
const ALL: Table[] = ['members', 'checkIns', 'matches', 'votes', 'photos'];

async function load<K extends Table>(table: K) {
  const state = await api<Record<Table, unknown>>('GET', `/state?tables=${table}`);
  return state[table];
}

export const loadMembers = async () => (await load('members')) as Membership[];
export const loadCheckIns = async () => (await load('checkIns')) as CheckIn[];
export const loadMatches = async () => (await load('matches')) as Match[];
export const loadVotes = async () => (await load('votes')) as Vote[];

export const loadPhotos = async () =>
  ((await load('photos')) as Omit<CourtPhoto, 'uri'>[]).map((p) => ({ ...p, uri: photoUrl(p.id) }));

export const loaders = { members: loadMembers, checkIns: loadCheckIns, matches: loadMatches, votes: loadVotes, photos: loadPhotos };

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

  const connect = () => {
    ws = new WebSocket(realtimeUrl());
    ws.onopen = () => {
      if (retries > 0) ALL.forEach(onChange);
      retries = 0;
    };
    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(String(e.data)) as { type: string; tables?: Table[] };
        if (msg.type === 'changed') msg.tables?.forEach(onChange);
      } catch {
        // ignore malformed messages
      }
    };
    ws.onclose = () => {
      if (closed) return;
      retries++;
      timer = setTimeout(connect, Math.min(30000, 1000 * 2 ** Math.min(retries, 5)));
    };
  };
  connect();

  return () => {
    closed = true;
    clearTimeout(timer);
    ws?.close();
  };
}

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
