/**
 * Community state (check-ins + matches).
 *
 * TODO(backend): this is an in-memory store so the UI can be built now.
 * Replace the bodies of the actions below with API calls (Supabase/Firebase/
 * own server) and keep the exported hooks' signatures; screens won't change.
 */
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';

import { ACCESS_OPTIONS, HOURS_PRESETS, hoursFromOsm, tally, type Access } from '@/features/community/facts';
import type { CheckIn, Match, NewMatch, Topic, User, Vote } from '@/features/community/types';
import type { Court } from '@/features/courts/osm';

// TODO(auth): replace with the signed-in user.
export const ME: User = { id: 'me', name: 'You' };

type State = { checkIns: CheckIn[]; matches: Match[]; votes: Vote[]; seeded: boolean };

let state: State = { checkIns: [], matches: [], votes: [], seeded: false };
const listeners = new Set<() => void>();

function setState(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const uid = () => Math.random().toString(36).slice(2, 10);

// ---------- actions ----------

export function checkIn(courtId: string, minutes: number) {
  const now = Date.now();
  const others = state.checkIns.filter((c) => c.user.id !== ME.id);
  setState({
    checkIns: [...others, { id: uid(), courtId, user: ME, createdAt: now, until: now + minutes * 60000 }],
  });
}

export function checkOut() {
  setState({ checkIns: state.checkIns.filter((c) => c.user.id !== ME.id) });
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
  const { checkIns, matches } = useCommunity();
  const now = useNow();
  return {
    hereNow: checkIns.filter((c) => c.courtId === courtId && isActive(c, now)),
    matches: matches.filter((m) => m.courtId === courtId && isUpcoming(m, now)).sort((a, b) => a.startsAt - b.startsAt),
  };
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

/** courtId → what people (or OSM) say about access, for dimming pins on the map. */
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

const NAMES = ['Lena', 'Max', 'Aylin', 'Jonas', 'Sophie', 'Luca', 'Mia', 'Elias', 'Hanna', 'Noah', 'Emre', 'Clara'];

/**
 * Fills the store with believable activity around central Munich so the app
 * looks alive in a demo. Deterministic, runs once. TODO(backend): delete.
 */
export function seedDemoData(courts: Court[]) {
  if (state.seeded || courts.length === 0) return;
  const center = { lat: 48.1374, lon: 11.5755 };
  const near = [...courts]
    .filter((c) => c.sport === 'table_tennis' || c.sport === 'basketball' || c.sport === 'beachvolleyball')
    .sort((a, b) => (a.lat - center.lat) ** 2 + (a.lon - center.lon) ** 2 - ((b.lat - center.lat) ** 2 + (b.lon - center.lon) ** 2))
    .slice(0, 8);

  const now = Date.now();
  const person = (i: number): User => ({ id: `demo-${i}`, name: NAMES[i % NAMES.length] });
  const checkIns: CheckIn[] = [];
  const matches: Match[] = [];
  const hour = 3600000;
  const nextHour = Math.ceil(now / hour) * hour;

  near.forEach((court, i) => {
    const people = [3, 1, 2, 0, 4, 1, 0, 2][i] ?? 0;
    for (let p = 0; p < people; p++) {
      const who = person(i * 3 + p);
      checkIns.push({ id: uid(), courtId: court.id, user: who, createdAt: now - 15 * 60000, until: now + (40 + p * 20) * 60000 });
    }
    if (i % 2 === 0) {
      const host = person(i + 5);
      matches.push({
        id: uid(),
        courtId: court.id,
        sport: court.sport,
        title: court.sport === 'basketball' ? '3 on 3, all welcome' : court.sport === 'table_tennis' ? 'Round the table' : 'Mixed doubles',
        startsAt: nextHour + i * hour,
        spots: court.sport === 'basketball' ? 6 : 4,
        level: i === 4 ? 'competitive' : 'casual',
        host,
        players: [host, person(i + 6)],
      });
    }
  });

  // Some votes so the vote UI isn't empty in a demo.
  const votes: Vote[] = [];
  near.slice(0, 5).forEach((court, i) => {
    for (let p = 0; p < 2 + i; p++) {
      votes.push({ courtId: court.id, topic: 'access', value: p === 3 ? 'restricted' : 'public', userId: `demo-${p}` });
      votes.push({ courtId: court.id, topic: 'hours', value: p % 3 === 2 ? '24/7' : 'dusk', userId: `demo-${p}` });
    }
  });

  setState({ checkIns, matches, votes, seeded: true });
}
