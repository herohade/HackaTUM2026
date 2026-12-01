/**
 * Community state: memberships, check-ins, matches, votes, photos and open hours.
 *
 * Two modes, same hooks for the screens:
 * - **Backend** (EXPO_PUBLIC_API_URL set, server/ running): actions update the screen at
 *   once, then write to the database; realtime changes reload the affected
 *   table, so everyone sees the same thing. See features/community/backend.ts.
 * - **Demo** (no API URL): everything stays on this phone, with made-up activity.
 *
 * On this phone you are always ME_ID (profile/store), in both modes. The server
 * knows you by your account's id; rows of that account are mapped to ME_ID as
 * they load (see "your rows from the server"). With the backend, a guest (not
 * logged in) gets no community data: features/auth/session.ts starts the sync
 * after log-in or sign-up and stops it on sign-out.
 *
 * Local in both modes, TODO(backend): open hours, open-hour reminders, and
 * check-ins made while "Show me at a spot" is off (the server can't hide a
 * check-in from other players yet, so those never reach it).
 */
import { useEffect, useMemo, useState } from 'react';

import * as backend from '@/features/community/backend';
import { DEMO_OPEN_HOURS, NAMES, person, seededRandom } from '@/features/community/demo-people';
import { ACCESS_OPTIONS, HOURS_PRESETS, hoursFromOsm, tally, type Access } from '@/features/community/facts';
import { nextReminderAt, REMINDER_LEAD_MINUTES, type OpenHour, type ReminderResult } from '@/features/community/open-hours';
import type { CheckIn, CourtPhoto, Match, Membership, NewMatch, Topic, User, Vote } from '@/features/community/types';
import { spotName } from '@/features/courts/format';
import type { Court } from '@/features/courts/osm';
import { SPORTS } from '@/features/courts/sports';
import { t } from '@/features/i18n';
import type { LatLon } from '@/features/location/use-location';
import {
  cancelReminders,
  ensureNotificationPermission,
  getPushToken,
  notifyCheckIn,
  scheduleReminder,
} from '@/features/notifications/notify';
import { pushFeed } from '@/features/notifications/store';
import { berlinWeek, berlinWeekStart } from '@/features/points/rules';
import { currentUser, getSettings, ME_ID } from '@/features/profile/store';
import { createStore, uid, useStore } from '@/features/store/create-store';
import { MINUTE } from '@/features/time/week';

/** The rule lives in community/check-in.ts; re-exported for screens that import it from here. */
export { CHECK_IN_RADIUS_M } from '@/features/community/check-in';

/**
 * You. `id` is always ME_ID. `name` is the name other players see: your
 * account's name with the backend, set by setMyName. Screens show your profile
 * instead: useMe() in profile/store.
 */
export const ME: User = { id: ME_ID, name: t('common.you') };

/** off: demo mode (no API URL). signed-out: the backend is set up, but nobody is logged in on this phone. */
export type BackendStatus = 'off' | 'signed-out' | 'connecting' | 'online' | 'error';

type State = {
  members: Membership[];
  /** All check-ins, including finished ones (the leaderboard needs the history). */
  checkIns: CheckIn[];
  matches: Match[];
  votes: Vote[];
  /** Newest first. */
  photos: CourtPhoto[];
  /** courtId → weekly open hour. TODO(backend): set by the spot's host. */
  openHours: Record<string, OpenHour>;
  /** Courts whose next open hour you asked to be reminded of. */
  reminders: string[];
  seeded: boolean;
  backend: BackendStatus;
  /** This phone gets real push notifications, so no local banners are needed. */
  pushReady: boolean;
};

const store = createStore<State>({
  members: [],
  checkIns: [],
  matches: [],
  votes: [],
  photos: [],
  openHours: {},
  reminders: [],
  seeded: false,
  backend: backend.backendEnabled ? 'signed-out' : 'off',
  pushReady: false,
});
/** Court lookup for notification texts; filled from the courts query. */
const courtsById = new Map<string, Court>();

export function registerCourts(courts: Court[]) {
  for (const c of courts) courtsById.set(c.id, c);
}

/** Read-only snapshot for other stores (games, coins). Screens use the hooks. */
export function getCommunity(): State {
  return store.get();
}

/** For other stores that derive from community data (points/store.ts rescores on new check-ins). */
export function subscribeCommunity(listener: () => void): () => void {
  return store.subscribe(listener);
}

// ---------- backend sync ----------

/**
 * Bumped by every start and stop. A load that finishes after you signed out
 * (or another account signed in) belongs to an older session and is dropped.
 */
let generation = 0;
let stopRealtime: (() => void) | null = null;
let markReady: () => void = () => {};
/** Resolves once signed in and loaded; writes wait for it instead of getting lost. Renewed on sign-out. */
let ready = new Promise<void>((resolve) => (markReady = resolve));
let knownCheckIns: Set<string> | null = null;
const reloadTimers = new Map<backend.Table, ReturnType<typeof setTimeout>>();
/** Your account's id on the server; null in demo mode and while nobody is signed in. */
let accountId: string | null = null;
/** setMyName ran: that name wins over the one the account had at sign-in. */
let nameChosen = false;
/** Ids of your check-ins kept on this phone only ("Show me at a spot" was off). */
const phoneOnly = new Set<string>();

/** For Developer settings: on the phone you are ME_ID, this is who you are on the server. */
export function serverAccountId(): string | null {
  return accountId;
}

/**
 * Loads the community data for a signed-in account and follows its changes.
 * Called after log-in, sign-up and a restored session; a no-op in demo mode and
 * when that account is already connected. Another account's data goes first.
 */
export function startCommunity(account: User) {
  if (!backend.backendEnabled || account.id === accountId) return;
  stopCommunity();
  const session = generation;
  accountId = account.id;
  if (!nameChosen) ME.name = account.name;
  connect(session, 0);
}

/** Between tries after a failed first load: 5 s, 10 s, 20 s, then every minute at most. */
const RETRY_BASE_MS = 5000;
const RETRY_MAX_MS = 60000;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * The first load and the realtime connection. A failure (offline, server down) shows as 'error'
 * and is tried again, or the app would drop every write until a restart or signing out.
 */
function connect(session: number, attempt: number) {
  store.set({ backend: 'connecting' });
  (async () => {
    try {
      await reloadAll();
      const unsubscribe = await backend.subscribe(scheduleReload);
      if (session !== generation) {
        unsubscribe();
        return;
      }
      stopRealtime = unsubscribe;
      store.set({ backend: 'online' });
      markReady();
      registerPush();
    } catch (e) {
      if (session !== generation) return;
      console.warn('Backend unavailable:', e);
      store.set({ backend: 'error' });
      retryTimer = setTimeout(() => {
        retryTimer = null;
        if (session === generation) connect(session, attempt + 1);
      }, Math.min(RETRY_MAX_MS, RETRY_BASE_MS * 2 ** attempt));
    }
  })();
}

/** Signed out: stops following changes and forgets the account's community data. A no-op in demo mode. */
export function stopCommunity() {
  if (!backend.backendEnabled) return;
  generation++;
  stopRealtime?.();
  stopRealtime = null;
  reloadTimers.forEach((timer) => clearTimeout(timer));
  reloadTimers.clear();
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  accountId = null;
  nameChosen = false;
  ME.name = t('common.you');
  knownCheckIns = null;
  phoneOnly.clear();
  // Let writes queued for the old session drain (runRemote skips them), or they'd block every later write.
  markReady();
  ready = new Promise<void>((resolve) => (markReady = resolve));
  store.set({ members: [], checkIns: [], matches: [], votes: [], photos: [], backend: 'signed-out', pushReady: false });
  stopHandlers.forEach((handler) => handler());
}

/** A table load that only lands if the session it started in is still the current one. */
function reloadInto<T>(load: () => Promise<T>, apply: (rows: T) => void): () => Promise<void> {
  return async () => {
    const session = generation;
    const rows = await load();
    if (session === generation) apply(rows);
  };
}

/** Loads one table into the store, with your rows mapped to ME_ID. */
const reloaders = new Map<backend.Table, () => Promise<void>>([
  ['members', reloadInto(backend.loadMembers, (rows) => store.set({ members: rows.map(localMember) }))],
  ['checkIns', reloadInto(backend.loadCheckIns, (rows) => applyCheckIns(rows))],
  ['matches', reloadInto(backend.loadMatches, (rows) => store.set({ matches: rows.map(localMatch) }))],
  ['votes', reloadInto(backend.loadVotes, (rows) => store.set({ votes: rows.map(localVote) }))],
  ['photos', reloadInto(backend.loadPhotos, (rows) => store.set({ photos: rows.map(localPhoto) }))],
]);

/**
 * Lets sibling stores (games/store.ts) plug into the shared realtime sync and
 * auth lifecycle. `apply` only lands if the session the load started in is
 * still the current one.
 */
export function registerReloader<T>(table: backend.Table, load: () => Promise<T>, apply: (rows: T) => void) {
  const reload = reloadInto(load, apply);
  reloaders.set(table, reload);
  if (store.get().backend === 'online') {
    reload().catch((e) => console.warn(`Reload ${table} failed:`, e));
  }
}

async function reloadAll() {
  await Promise.all([...reloaders.values()].map((reload) => reload()));
}

/** Gaps before retrying a failed reload; after the last, the next change or reconnect reloads it. */
const RELOAD_RETRY_MS = [1000, 2000, 4000, 8000];

/**
 * Realtime fires once per row; wait a moment and reload the table once. A
 * failed reload is retried: when the phone switches networks (Wi-Fi to mobile
 * data) Android cancels the request, and without a retry the change, e.g. a
 * buddy accepting your match, would be missed until something else changes.
 */
function scheduleReload(table: backend.Table) {
  reloadWithRetry(table, 0, 300);
}

function reloadWithRetry(table: backend.Table, attempt: number, delay: number) {
  clearTimeout(reloadTimers.get(table));
  const session = generation;
  reloadTimers.set(
    table,
    setTimeout(async () => {
      try {
        await reloaders.get(table)?.();
      } catch (e) {
        if (session !== generation) return;
        const retryIn = RELOAD_RETRY_MS[attempt];
        console.warn(`Reload ${table} failed${retryIn ? `, retrying in ${retryIn / 1000} s` : ''}:`, e);
        if (retryIn) reloadWithRetry(table, attempt + 1, retryIn);
      }
    }, delay),
  );
}

/** Reload a table now (e.g. a screen waiting on someone else's answer). No-op without the backend or a session. */
export function refreshTable(table: backend.Table) {
  if (!backend.backendEnabled || accountId === null || store.get().backend !== 'online') return;
  scheduleReload(table);
}

const stopHandlers: (() => void)[] = [];

/** Sibling stores (games/store.ts) forget their data on sign-out too. */
export function onCommunityStop(handler: () => void) {
  stopHandlers.push(handler);
}

/**
 * Stores the server's check-ins plus the ones kept on this phone, and
 * announces new arrivals at your courts.
 */
function applyCheckIns(rows: CheckIn[]) {
  const now = Date.now();
  const fromServer = rows.filter((c) => !phoneOnly.has(c.id)).map((c) => localCheckIn(c, now));
  if (knownCheckIns) {
    for (const c of fromServer) {
      const fresh = !knownCheckIns.has(c.id) && now - c.createdAt < 5 * MINUTE;
      if (fresh && c.verified && c.user.id !== ME.id && isMemberOf(c.courtId)) announceArrival(c);
    }
  }
  knownCheckIns = new Set(rows.map((c) => c.id));
  const keptHere = store.get().checkIns.filter((c) => phoneOnly.has(c.id));
  store.set({ checkIns: [...fromServer, ...keptHere] });
}

/** Someone checked in at one of your courts: into the feed, plus a banner unless the server pushes one. */
function announceArrival(c: CheckIn) {
  pushFeed({ kind: 'check-in', courtId: c.courtId, who: c.user }, c.createdAt);
  if (store.get().pushReady) return;
  const court = courtsById.get(c.courtId);
  if (court) notifyCheckIn({ courtId: court.id, courtName: spotName(court), emoji: SPORTS[court.sport].emoji, who: c.user.name });
}

async function registerPush() {
  const token = await getPushToken();
  if (!token) return;
  try {
    await backend.registerPushToken(token);
    store.set({ pushReady: true });
  } catch (e) {
    console.warn(e);
  }
}

const ensuredCourts = new Set<string>();
export async function ensureCourt(courtId: string) {
  if (ensuredCourts.has(courtId)) return;
  const court = courtsById.get(courtId);
  if (!court) throw new Error(`Court ${courtId} not loaded`);
  await backend.ensureCourt(court);
  ensuredCourts.add(courtId);
}

let writeQueue: Promise<void> = Promise.resolve();

/** Write to the backend after the optimistic local update; writes stay ordered and on failure reload to undo. */
export function runRemote(write: () => Promise<void>, reload: backend.Table[]) {
  // Guests can't write (the screens ask them to log in first), and there's no account to write as.
  if (!backend.backendEnabled || accountId === null || store.get().backend === 'error') return;
  const session = generation;
  const task = writeQueue
    .then(() => ready)
    .then(() => (session === generation ? write() : undefined));
  writeQueue = task.catch(() => {});
  task
    .then(() => reload.forEach(scheduleReload))
    .catch((e) => {
      console.warn(e);
      reloadAll().catch((reloadError) => console.warn('Reload after a failed write failed:', reloadError));
    });
}
const remote = runRemote;

// ---------- your rows from the server ----------
// The server has no district or "hidden" yet (TODO(backend)): your own rows
// take them from your profile and settings on this phone.

const localId = (id: string) => (id === accountId ? ME_ID : id);
export const localUser = (u: User): User => (u.id === accountId ? currentUser() : u);
const localMember = (m: Membership): Membership => ({ ...m, userId: localId(m.userId) });
const localVote = (v: Vote): Vote => ({ ...v, userId: localId(v.userId) });
const localMatch = (m: Match): Match => ({ ...m, host: localUser(m.host), players: m.players.map(localUser) });
const localPhoto = (p: CourtPhoto): CourtPhoto => ({ ...p, user: localUser(p.user) });

function localCheckIn(c: CheckIn, now: number): CheckIn {
  if (c.user.id !== accountId) return c;
  return { ...c, user: currentUser(), hidden: isActive(c, now) && !getSettings().visible };
}

// ---------- actions ----------

export async function joinCommunity(courtId: string) {
  if (isMemberOf(courtId)) return;
  store.set({ members: [...store.get().members, { courtId, userId: ME.id, joinedAt: Date.now() }] });
  remote(async () => {
    await ensureCourt(courtId);
    await backend.join(courtId);
  }, ['members']);
  const allowed = await ensureNotificationPermission();
  if (backend.backendEnabled) {
    if (allowed && !store.get().pushReady) registerPush();
  } else {
    simulateArrivalSoon(courtId);
  }
}

export function leaveCommunity(courtId: string) {
  store.set({ members: store.get().members.filter((m) => !(m.courtId === courtId && m.userId === ME.id)) });
  remote(() => backend.leave(courtId, ME.id), ['members']);
}

/** End any running check-in of `user`; finished check-ins stay as history. */
function endCheckIns(checkIns: CheckIn[], userId: string, now: number) {
  return checkIns.map((c) => (c.user.id === userId && c.until > now ? { ...c, until: now } : c));
}

function addCheckIn(checkIn: CheckIn) {
  store.set({ checkIns: [...endCheckIns(store.get().checkIns, checkIn.user.id, checkIn.createdAt), checkIn] });
  // Demo mode only; with the backend, arrivals come in through applyCheckIns.
  if (!backend.backendEnabled && checkIn.user.id !== ME.id && isMemberOf(checkIn.courtId)) announceArrival(checkIn);
}

/**
 * Check in at a court. `verified` means the phone was at the court (the caller
 * decides with community/check-in.ts); only verified check-ins score. With the
 * backend the server decides again from `position`, within CHECK_IN_RADIUS_M,
 * and never stores the position: without one, it counts the check-in as
 * unverified.
 *
 * "Show me at a spot" off hides it from other players. The server can't do
 * that yet, so then it stays on this phone and ends any check-in you have on
 * the server. TODO(backend): a hidden flag on the server.
 */
export function checkIn(courtId: string, minutes: number, verified: boolean, position: LatLon | null = null) {
  const now = Date.now();
  const hidden = !getSettings().visible;
  const row: CheckIn = { id: uid(), courtId, user: currentUser(), createdAt: now, until: now + minutes * MINUTE, verified, hidden };
  addCheckIn(row);
  if (hidden) {
    phoneOnly.add(row.id);
    remote(() => backend.checkOut(), ['checkIns']);
    return;
  }
  if (__DEV__ && backend.backendEnabled && verified && !position) {
    console.warn('checkIn without a position: the server will count it as unverified.');
  }
  remote(async () => {
    await ensureCourt(courtId);
    await backend.checkIn(courtId, minutes, position);
  }, ['checkIns']);
}

export function checkOut() {
  store.set({ checkIns: endCheckIns(store.get().checkIns, ME.id, Date.now()) });
  remote(() => backend.checkOut(), ['checkIns']);
}

/**
 * "Show me at a spot" changed: applies to the check-in you're in right now too.
 * With the backend, hiding takes it off the server and keeps it on this phone;
 * showing again starts with your next check-in (the server needs your position
 * to take it back).
 */
export function setMyCheckInHidden(hidden: boolean) {
  const now = Date.now();
  const running = store.get().checkIns.filter((c) => c.user.id === ME.id && isActive(c, now));
  store.set({ checkIns: store.get().checkIns.map((c) => (running.includes(c) ? { ...c, hidden } : c)) });
  const onServer = running.filter((c) => !phoneOnly.has(c.id));
  if (!hidden || onServer.length === 0) return;
  onServer.forEach((c) => phoneOnly.add(c.id));
  remote(() => backend.checkOut(), ['checkIns']);
}

/**
 * Your display name on leaderboards and in other people's notifications. The
 * root layout calls it with your profile name; with the backend it's saved to
 * your account.
 */
export function setMyName(name: string) {
  const clean = name.trim().slice(0, 30);
  if (!clean || clean === ME.name) return;
  ME.name = clean;
  nameChosen = true;
  const rename = (u: User) => (u.id === ME.id ? { ...u, name: clean } : u);
  const { checkIns, matches, photos } = store.get();
  store.set({
    checkIns: checkIns.map((c) => ({ ...c, user: rename(c.user) })),
    matches: matches.map((m) => ({ ...m, host: rename(m.host), players: m.players.map(rename) })),
    photos: photos.map((p) => ({ ...p, user: rename(p.user) })),
  });
  remote(() => backend.rename(clean), ['checkIns', 'matches', 'photos', 'buddyRequests', 'games']);
}

export function createMatch(input: NewMatch): Match {
  const me = currentUser();
  const match: Match = { ...input, id: uid(), host: me, players: [me] };
  store.set({ matches: [...store.get().matches, match] });
  remote(async () => {
    await ensureCourt(input.courtId);
    await backend.createMatch(input);
  }, ['matches']);
  return match;
}

export function joinMatch(matchId: string) {
  store.set({
    matches: store.get().matches.map((m) =>
      m.id === matchId && !m.players.some((p) => p.id === ME.id) && m.players.length < m.spots
        ? { ...m, players: [...m.players, currentUser()] }
        : m,
    ),
  });
  remote(() => backend.joinMatch(matchId), ['matches']);
}

export function leaveMatch(matchId: string) {
  const isHost = store.get().matches.some((m) => m.id === matchId && m.host.id === ME.id);
  remote(() => backend.leaveMatch(matchId, ME.id, isHost), ['matches']);
  store.set({
    matches: store
      .get()
      .matches.map((m) => (m.id === matchId ? { ...m, players: m.players.filter((p) => p.id !== ME.id) } : m))
      // A match whose host left is cancelled.
      .filter((m) => m.id !== matchId || m.host.id !== ME.id),
  });
}

/** One vote per person per topic. Voting for your current answer again takes the vote back. */
export function vote(courtId: string, topic: Topic, value: string) {
  const mine = (v: Vote) => v.courtId === courtId && v.topic === topic && v.userId === ME.id;
  const votes = store.get().votes;
  const current = votes.find(mine);
  const rest = votes.filter((v) => !mine(v));
  const takeBack = current?.value === value;
  store.set({ votes: takeBack ? rest : [...rest, { courtId, topic, value, userId: ME.id }] });
  remote(async () => {
    await ensureCourt(courtId);
    await backend.vote(courtId, topic, takeBack ? null : value, ME.id);
  }, ['votes']);
}

/** Add a photo of a court you're a member of. `uri` shows it right away; `base64` is uploaded. */
export function addPhoto(courtId: string, photo: { uri: string; base64: string }) {
  const local: CourtPhoto = { id: uid(), courtId, user: currentUser(), createdAt: Date.now(), uri: photo.uri };
  store.set({ photos: [local, ...store.get().photos] });
  remote(() => backend.addPhoto(courtId, photo.base64), ['photos']);
}

/** Remove one of your own photos. */
export function removePhoto(photoId: string) {
  store.set({ photos: store.get().photos.filter((p) => p.id !== photoId) });
  remote(() => backend.removePhoto(photoId), ['photos']);
}

/** TODO(backend): only the spot's host may change this. */
export function setOpenHour(courtId: string, openHour: OpenHour) {
  store.set({ openHours: { ...store.get().openHours, [courtId]: openHour } });
}

/**
 * "Remind me": an OS notification REMINDER_LEAD_MINUTES before the next open
 * hour. Only the next one; your home spot's is kept up to date week by week by
 * home-reminder.ts. TODO(backend): recurring reminders from the server.
 */
export async function remindOpenHour(courtId: string): Promise<ReminderResult> {
  const oh = store.get().openHours[courtId];
  if (!oh) return 'no-open-hour';
  if (!(await ensureNotificationPermission())) return 'not-allowed';
  const court = courtsById.get(courtId);
  await scheduleReminder({
    courtId,
    title: t('notify.openHourTitle', { minutes: REMINDER_LEAD_MINUTES }),
    body: court ? t('notify.openHourBodyAt', { spot: spotName(court) }) : t('notify.openHourBody'),
    at: nextReminderAt(oh, Date.now()),
  });
  const { reminders } = store.get();
  if (!reminders.includes(courtId)) store.set({ reminders: [...reminders, courtId] });
  return 'scheduled';
}

/** Cancels one court's reminder, e.g. your old home spot's after you picked a new one. */
export async function cancelOpenHourReminder(courtId: string) {
  await cancelReminders([courtId]);
  store.set({ reminders: store.get().reminders.filter((id) => id !== courtId) });
}

/** "Open hour reminders" switched off, or signed out: cancels every reminder you set. */
export async function cancelOpenHourReminders() {
  await cancelReminders(store.get().reminders);
  store.set({ reminders: [] });
}

// ---------- hooks ----------

export function useCommunity(): State {
  return useStore(store);
}

/** Current time, re-rendering every `ms` so check-ins expire on screen. */
export function useNow(ms = 30000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/**
 * Still checked in. `now` is the hooks' clock, which ticks every 30 s; a
 * check-out ends the visit at the real time, which can be later than that
 * tick, so compare against whichever is later. Otherwise "Leave" (yours or
 * someone else's) kept showing you as there for up to half a minute.
 */
const isActive = (c: CheckIn, now: number) => c.until > Math.max(now, Date.now());
/** Matches stay listed until an hour after kick-off. */
export const isUpcoming = (m: Match, now: number) => m.startsAt > now - 3600000;
const isMemberOf = (courtId: string) => store.get().members.some((m) => m.courtId === courtId && m.userId === ME.id);

/** People at a court right now that you can see: not you, and not hidden. */
export function othersHereNow(courtId: string, now = Date.now()): User[] {
  return store
    .get()
    .checkIns.filter((c) => c.courtId === courtId && isActive(c, now) && c.user.id !== ME.id && !c.hidden)
    .map((c) => c.user);
}

/** Map of courtId → number of people there now. */
export function useLiveCounts(): Map<string, number> {
  const { checkIns } = useCommunity();
  const now = useNow();
  // The clock ticks every 30 s. Going through a string key keeps the same Map
  // while nobody came or left, so the map doesn't rebuild its cluster index and
  // re-render every pin on each tick.
  const key = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of checkIns) if (isActive(c, now)) counts.set(c.courtId, (counts.get(c.courtId) ?? 0) + 1);
    return JSON.stringify([...counts].sort(([a], [b]) => (a < b ? -1 : 1)));
  }, [checkIns, now]);
  return useMemo(() => new Map<string, number>(JSON.parse(key) as [string, number][]), [key]);
}

export function useCourtCommunity(courtId: string) {
  const { checkIns, matches, members } = useCommunity();
  const now = useNow();
  return {
    hereNow: checkIns.filter((c) => c.courtId === courtId && isActive(c, now)),
    matches: matches.filter((m) => m.courtId === courtId && isUpcoming(m, now)).sort((a, b) => a.startsAt - b.startsAt),
    /** Matches that already happened here (last 30 days), newest first. */
    recent: matches.filter((m) => m.courtId === courtId && !isUpcoming(m, now)).sort((a, b) => b.startsAt - a.startsAt),
    memberCount: members.filter((m) => m.courtId === courtId).length,
    isMember: members.some((m) => m.courtId === courtId && m.userId === ME.id),
  };
}

export function useCourtPhotos(courtId: string): CourtPhoto[] {
  const { photos } = useCommunity();
  return useMemo(() => photos.filter((p) => p.courtId === courtId), [photos, courtId]);
}

/** Ids of the courts you've joined. */
export function useMyCommunities(): Set<string> {
  const { members } = useCommunity();
  return useMemo(() => new Set(members.filter((m) => m.userId === ME.id).map((m) => m.courtId)), [members]);
}

export function useMyCheckIn(): CheckIn | undefined {
  const { checkIns } = useCommunity();
  const now = useNow();
  return checkIns.find((c) => c.user.id === ME.id && isActive(c, now));
}

export function useOpenHour(courtId: string | undefined): OpenHour | undefined {
  const { openHours } = useCommunity();
  return courtId ? openHours[courtId] : undefined;
}

export function useHasReminder(courtId: string): boolean {
  return useCommunity().reminders.includes(courtId);
}

const ACCESS_VALUES = ACCESS_OPTIONS.map((o) => o.value);
const HOURS_VALUES = HOURS_PRESETS.map((o) => o.value);

/** Vote results for one court. */
export function useCourtFacts(court: Court) {
  const { votes } = useCommunity();
  return {
    access: tally(votes, court.id, 'access', ME.id, ACCESS_VALUES, court.access),
    hours: tally(votes, court.id, 'hours', ME.id, HOURS_VALUES, hoursFromOsm(court.hours)),
  };
}

/** courtId → what people (or OSM) say about access, for the map. */
export function useAccessByCourt(courts: Court[]): Map<string, Access> {
  const { votes } = useCommunity();
  return useMemo(() => {
    const out = new Map<string, Access>();
    for (const c of courts) if (c.access) out.set(c.id, c.access);
    const voted = new Set(votes.filter((v) => v.topic === 'access').map((v) => v.courtId));
    for (const id of voted) {
      const t = tally(votes, id, 'access', ME.id, ACCESS_VALUES, undefined);
      if (t.answer) out.set(id, t.answer as Access);
    }
    return out;
  }, [courts, votes]);
}

export const isPlaying = (m: Match) => m.players.some((p) => p.id === ME.id);

// ---------- demo data (only without the backend) ----------

/**
 * The one demo switch: true once seedDemoData ran, which it never does with
 * the backend. Every simulated other player (arrivals, buddy requests, the
 * opponent confirming a result) checks it, so without the seed nobody is
 * simulated and no result confirms itself.
 */
export function isDemo(): boolean {
  return store.get().seeded;
}

/** Demo mode: fills the store with believable activity around central Munich. Runs once. */
export function seedDemoData(courts: Court[]) {
  if (backend.backendEnabled || store.get().seeded || courts.length === 0) return;
  registerCourts(courts);
  const rand = seededRandom(42);
  const center = { lat: 48.1374, lon: 11.5755 };
  const near = [...courts]
    .filter((c) => c.sport === 'table_tennis' || c.sport === 'basketball' || c.sport === 'beachvolleyball')
    .sort((a, b) => (a.lat - center.lat) ** 2 + (a.lon - center.lon) ** 2 - ((b.lat - center.lat) ** 2 + (b.lon - center.lon) ** 2))
    .slice(0, 8);

  const now = Date.now();
  const day = 86400000;
  const hour = 3600000;
  const nextHour = Math.ceil(now / hour) * hour;
  const members: Membership[] = [];
  const checkIns: CheckIn[] = [];
  const matches: Match[] = [];
  const votes: Vote[] = [];
  const openHours: Record<string, OpenHour> = {};

  near.forEach((court, i) => {
    const memberCount = 6 + Math.floor(rand() * 18);
    const offset = i * 5;
    for (let m = 0; m < memberCount; m++) {
      const who = person(offset + m);
      members.push({ courtId: court.id, userId: who.id, joinedAt: now - (5 + m) * day });
      // History for the leaderboard: keen regulars come most days, others now and then.
      const visits = Math.floor(rand() * (m < 3 ? 18 : 6));
      for (let v = 0; v < visits; v++) {
        const start = now - Math.floor(1 + rand() * 29) * day - Math.floor(rand() * 8) * hour;
        checkIns.push({ id: uid(), courtId: court.id, user: who, createdAt: start, until: start + hour, verified: true });
      }
    }

    // People there right now
    const hereNow = [3, 1, 2, 0, 4, 1, 0, 2][i] ?? 0;
    for (let p = 0; p < hereNow; p++) {
      const who = person(offset + p);
      checkIns.push({ id: uid(), courtId: court.id, user: who, createdAt: now - 15 * 60000, until: now + (40 + p * 20) * 60000, verified: true });
    }

    if (i % 2 === 0) {
      const host = person(offset + 1);
      matches.push({
        id: uid(),
        courtId: court.id,
        sport: court.sport,
        title: t(court.sport === 'basketball' ? 'demo.match3on3' : court.sport === 'table_tennis' ? 'newMatch.title.table_tennis' : 'demo.mixedDoubles'),
        startsAt: nextHour + i * hour,
        spots: court.sport === 'basketball' ? 6 : 4,
        level: i === 4 ? 'competitive' : 'casual',
        host,
        players: [host, person(offset + 2)],
      });
    }

    // A few games that already happened, so "Recent matches" and the leaderboard have history.
    for (let k = 0; k < 3; k++) {
      const host = person(offset + k);
      const start = now - (1 + k * 3 + i) * day - (2 + k) * hour;
      matches.push({
        id: uid(),
        courtId: court.id,
        sport: court.sport,
        title: t((['demo.afterWork', 'demo.sundayDoubles', 'demo.quickGame'] as const)[k]),
        startsAt: start,
        spots: 4,
        level: 'casual',
        host,
        players: [host, person(offset + k + 1), person(offset + k + 2)],
      });
    }

    if (i < 5) {
      for (let p = 0; p < 2 + i; p++) {
        const who = person(offset + p).id;
        votes.push({ courtId: court.id, topic: 'access', value: p === 3 ? 'restricted' : 'public', userId: who });
        votes.push({ courtId: court.id, topic: 'hours', value: p % 3 === 2 ? '24/7' : 'dusk', userId: who });
      }
    }

    const [weekday, startHour] = DEMO_OPEN_HOURS[i] ?? DEMO_OPEN_HOURS[0];
    openHours[court.id] = { weekday, hour: startHour };
  });

  store.set({ members, checkIns, matches, votes, openHours, seeded: true });
  pushDemoWeeklyRecap(now);
}

/**
 * Demo: last week's recap notification, "sent" Monday 08:00, so the Weekly recap
 * screen can be opened from the feed. TODO(backend): a weekly job sends it.
 */
function pushDemoWeeklyRecap(now: number) {
  const thisWeek = berlinWeek(now);
  const sentAt = Math.min(now, berlinWeekStart(thisWeek) + 8 * 3600000);
  pushFeed({ kind: 'weekly-recap', weekStart: berlinWeekStart(thisWeek - 1) }, sentAt);
}

/**
 * Demo: a regular of the court who isn't playing anywhere "arrives" and checks
 * in. Returns who arrived. With the backend, real check-ins replace this.
 */
export function demoRegularArrives(courtId: string): User {
  const { members, checkIns } = store.get();
  const regulars = members.filter((m) => m.courtId === courtId && m.userId !== ME.id);
  const busy = new Set(checkIns.filter((c) => c.until > Date.now()).map((c) => c.user.id));
  const candidate = regulars.find((m) => !busy.has(m.userId));
  const idx = candidate ? NAMES.findIndex((_, i) => person(i).id === candidate.userId) : Math.floor(Math.random() * NAMES.length);
  const who = person(idx < 0 ? 0 : idx);
  const now = Date.now();
  addCheckIn({ id: uid(), courtId, user: who, createdAt: now, until: now + 3600000, verified: true });
  return who;
}

/** Demo: shortly after you join a court, one of its regulars "arrives", so you can see the notification. */
function simulateArrivalSoon(courtId: string) {
  if (!isDemo()) return;
  setTimeout(() => demoRegularArrives(courtId), 10000);
}
