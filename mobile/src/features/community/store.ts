/**
 * Community state: memberships, check-ins, matches and votes.
 *
 * TODO(backend): this is an in-memory store so the UI can be built now.
 * Replace the bodies of the actions below with API calls (Supabase/Firebase/
 * own server) and keep the exported hooks' signatures; screens won't change.
 */
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';

import { ACCESS_OPTIONS, HOURS_PRESETS, hoursFromOsm, tally, type Access } from '@/features/community/facts';
import { leaderboard, type Standing } from '@/features/community/leaderboard';
import type { CheckIn, Match, Membership, NewMatch, Topic, User, Vote } from '@/features/community/types';
import { courtTitle } from '@/features/courts/format';
import type { Court } from '@/features/courts/osm';
import { SPORTS } from '@/features/courts/sports';
import { ensureNotificationPermission, notifyCheckIn } from '@/features/notifications/notify';

// TODO(auth): replace with the signed-in user.
export const ME: User = { id: 'me', name: 'You' };

type State = {
  members: Membership[];
  /** All check-ins, including finished ones (the leaderboard needs the history). */
  checkIns: CheckIn[];
  matches: Match[];
  votes: Vote[];
  seeded: boolean;
};

let state: State = { members: [], checkIns: [], matches: [], votes: [], seeded: false };
const listeners = new Set<() => void>();
/** Court lookup for notification texts; filled from the courts query. */
const courtsById = new Map<string, Court>();

function setState(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const uid = () => Math.random().toString(36).slice(2, 10);

export function registerCourts(courts: Court[]) {
  for (const c of courts) courtsById.set(c.id, c);
}

// ---------- actions ----------

export async function joinCommunity(courtId: string) {
  if (isMemberOf(courtId)) return;
  setState({ members: [...state.members, { courtId, userId: ME.id, joinedAt: Date.now() }] });
  await ensureNotificationPermission();
  simulateArrivalSoon(courtId);
}

export function leaveCommunity(courtId: string) {
  setState({ members: state.members.filter((m) => !(m.courtId === courtId && m.userId === ME.id)) });
}

/** End any running check-in of `user`; finished check-ins stay as history. */
function endCheckIns(checkIns: CheckIn[], userId: string, now: number) {
  return checkIns.map((c) => (c.user.id === userId && c.until > now ? { ...c, until: now } : c));
}

function addCheckIn(checkIn: CheckIn) {
  setState({ checkIns: [...endCheckIns(state.checkIns, checkIn.user.id, checkIn.createdAt), checkIn] });
  // TODO(backend): the server pushes this to every member of the court.
  if (checkIn.user.id !== ME.id && isMemberOf(checkIn.courtId)) {
    const court = courtsById.get(checkIn.courtId);
    if (court) {
      notifyCheckIn({ courtId: court.id, courtName: courtTitle(court), emoji: SPORTS[court.sport].emoji, who: checkIn.user.name });
    }
  }
}

/**
 * `verified` means the phone was at the court. Only verified check-ins count
 * for the leaderboard; the court screen decides (see CHECK_IN_RADIUS_M).
 */
export function checkIn(courtId: string, minutes: number, verified: boolean) {
  const now = Date.now();
  addCheckIn({ id: uid(), courtId, user: ME, createdAt: now, until: now + minutes * 60000, verified });
}

export function checkOut() {
  setState({ checkIns: endCheckIns(state.checkIns, ME.id, Date.now()) });
}

export function createMatch(input: NewMatch): Match {
  const match: Match = { ...input, id: uid(), host: ME, players: [ME] };
  setState({ matches: [...state.matches, match] });
  return match;
}

export function joinMatch(matchId: string) {
  setState({
    matches: state.matches.map((m) =>
      m.id === matchId && !m.players.some((p) => p.id === ME.id) && m.players.length < m.spots
        ? { ...m, players: [...m.players, ME] }
        : m,
    ),
  });
}

export function leaveMatch(matchId: string) {
  setState({
    matches: state.matches
      .map((m) => (m.id === matchId ? { ...m, players: m.players.filter((p) => p.id !== ME.id) } : m))
      // A match whose host left is cancelled.
      .filter((m) => m.id !== matchId || m.host.id !== ME.id),
  });
}

/** One vote per person per topic. Voting for your current answer again takes the vote back. */
export function vote(courtId: string, topic: Topic, value: string) {
  const mine = (v: Vote) => v.courtId === courtId && v.topic === topic && v.userId === ME.id;
  const current = state.votes.find(mine);
  const rest = state.votes.filter((v) => !mine(v));
  setState({ votes: current?.value === value ? rest : [...rest, { courtId, topic, value, userId: ME.id }] });
}

// ---------- hooks ----------

export function useCommunity(): State {
  return useSyncExternalStore(subscribe, () => state, () => state);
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

const isActive = (c: CheckIn, now: number) => c.until > now;
/** Matches stay listed until an hour after kick-off. */
export const isUpcoming = (m: Match, now: number) => m.startsAt > now - 3600000;
const isMemberOf = (courtId: string) => state.members.some((m) => m.courtId === courtId && m.userId === ME.id);

/** Map of courtId → number of people there now. */
export function useLiveCounts(): Map<string, number> {
  const { checkIns } = useCommunity();
  const now = useNow();
  return useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of checkIns) if (isActive(c, now)) counts.set(c.courtId, (counts.get(c.courtId) ?? 0) + 1);
    return counts;
  }, [checkIns, now]);
}

export function useCourtCommunity(courtId: string) {
  const { checkIns, matches, members } = useCommunity();
  const now = useNow();
  return {
    hereNow: checkIns.filter((c) => c.courtId === courtId && isActive(c, now)),
    matches: matches.filter((m) => m.courtId === courtId && isUpcoming(m, now)).sort((a, b) => a.startsAt - b.startsAt),
    memberCount: members.filter((m) => m.courtId === courtId).length,
    isMember: members.some((m) => m.courtId === courtId && m.userId === ME.id),
  };
}

export function useLeaderboard(courtId: string): Standing[] {
  const { checkIns, matches } = useCommunity();
  const now = useNow();
  return useMemo(() => leaderboard(courtId, checkIns, matches, now), [courtId, checkIns, matches, now]);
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

// ---------- demo data ----------
// TODO(backend): delete this section once real people use the app.

const NAMES = [
  'Lena', 'Max', 'Aylin', 'Jonas', 'Sophie', 'Luca', 'Mia', 'Elias', 'Hanna', 'Noah', 'Emre', 'Clara',
  'Felix', 'Yara', 'Paul', 'Ida', 'Mateo', 'Greta', 'Ben', 'Selin', 'Anton', 'Lea', 'Karim', 'Frieda',
];
const person = (i: number): User => ({ id: `demo-${i % NAMES.length}`, name: NAMES[i % NAMES.length] });

/** Small deterministic random generator, so the demo looks the same every time. */
function seededRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fills the store with believable activity around central Munich. Runs once. */
export function seedDemoData(courts: Court[]) {
  if (state.seeded || courts.length === 0) return;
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
        title: court.sport === 'basketball' ? '3 on 3, all welcome' : court.sport === 'table_tennis' ? 'Round the table' : 'Mixed doubles',
        startsAt: nextHour + i * hour,
        spots: court.sport === 'basketball' ? 6 : 4,
        level: i === 4 ? 'competitive' : 'casual',
        host,
        players: [host, person(offset + 2)],
      });
    }

    if (i < 5) {
      for (let p = 0; p < 2 + i; p++) {
        const who = person(offset + p).id;
        votes.push({ courtId: court.id, topic: 'access', value: p === 3 ? 'restricted' : 'public', userId: who });
        votes.push({ courtId: court.id, topic: 'hours', value: p % 3 === 2 ? '24/7' : 'dusk', userId: who });
      }
    }
  });

  setState({ members, checkIns, matches, votes, seeded: true });
}

/**
 * Demo: shortly after you join a court, one of its regulars "arrives", so you
 * can see the notification. TODO(backend): real check-ins replace this.
 */
function simulateArrivalSoon(courtId: string) {
  setTimeout(() => {
    const members = state.members.filter((m) => m.courtId === courtId && m.userId !== ME.id);
    const busy = new Set(state.checkIns.filter((c) => c.until > Date.now()).map((c) => c.user.id));
    const candidate = members.find((m) => !busy.has(m.userId));
    const idx = candidate ? NAMES.findIndex((_, i) => person(i).id === candidate.userId) : Math.floor(Math.random() * NAMES.length);
    const who = person(idx < 0 ? 0 : idx);
    const now = Date.now();
    addCheckIn({ id: uid(), courtId, user: who, createdAt: now, until: now + 3600000, verified: true });
  }, 10000);
}
