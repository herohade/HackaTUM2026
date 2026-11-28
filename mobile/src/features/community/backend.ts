/**
 * Supabase data access for the community store. Knows nothing about React or
 * the store; store.ts calls these and keeps the UI state.
 * Schema: supabase/migrations/*_community.sql
 */
import type { CheckIn, Level, Match, Membership, NewMatch, Topic, User, Vote } from '@/features/community/types';
import type { Court, Sport } from '@/features/courts/osm';
import type { LatLon } from '@/features/location/use-location';
import { supabase } from '@/lib/supabase';

export const backendEnabled = supabase != null;

/** How far back we load check-ins and matches (the leaderboard window). */
const HISTORY_DAYS = 30;

function db() {
  if (!supabase) throw new Error('Supabase is not configured');
  return supabase;
}

const ms = (iso: string) => new Date(iso).getTime();
const iso = (time: number) => new Date(time).toISOString();
const since = () => iso(Date.now() - HISTORY_DAYS * 86400000);
const name = (profile: { name: string } | { name: string }[] | null | undefined) =>
  (Array.isArray(profile) ? profile[0]?.name : profile?.name) ?? 'Player';

function fail(error: { message: string } | null, what: string) {
  if (error) throw new Error(`${what}: ${error.message}`);
}

/** PostgREST returns at most 1000 rows per request; page through everything. */
async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>, what: string) {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999);
    fail(error, what);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) return out;
  }
}

// ---------- auth ----------

/** Signs in anonymously (once per install) and returns the user with their profile name. */
export async function signIn(): Promise<User> {
  const { data: existing } = await db().auth.getSession();
  let userId = existing.session?.user.id;
  if (!userId) {
    const { data, error } = await db().auth.signInAnonymously();
    fail(error, 'Anonymous sign-in');
    userId = data.user!.id;
  }
  const { data: profile } = await db().from('profiles').select('name').eq('id', userId).maybeSingle();
  return { id: userId, name: profile?.name ?? 'Player' };
}

export async function rename(newName: string) {
  const { data } = await db().auth.getUser();
  const { error } = await db().from('profiles').update({ name: newName }).eq('id', data.user!.id);
  fail(error, 'Rename');
}

// ---------- reads ----------

export type Table = 'members' | 'checkIns' | 'matches' | 'votes';

export async function loadMembers(): Promise<Membership[]> {
  const rows = await fetchAll<{ court_id: string; user_id: string; joined_at: string }>(
    (a, b) => db().from('memberships').select('court_id, user_id, joined_at').range(a, b),
    'Load memberships',
  );
  return rows.map((r) => ({ courtId: r.court_id, userId: r.user_id, joinedAt: ms(r.joined_at) }));
}

export async function loadCheckIns(): Promise<CheckIn[]> {
  type Row = { id: string; court_id: string; user_id: string; created_at: string; until: string; verified: boolean; profile: { name: string } | null };
  const rows = await fetchAll<Row>(
    (a, b) =>
      db()
        .from('check_ins')
        .select('id, court_id, user_id, created_at, until, verified, profile:profiles(name)')
        .gte('created_at', since())
        .order('created_at')
        .range(a, b) as unknown as PromiseLike<{ data: Row[] | null; error: { message: string } | null }>,
    'Load check-ins',
  );
  return rows.map((r) => ({
    id: r.id,
    courtId: r.court_id,
    user: { id: r.user_id, name: name(r.profile) },
    createdAt: ms(r.created_at),
    until: ms(r.until),
    verified: r.verified,
  }));
}

export async function loadMatches(): Promise<Match[]> {
  type Row = {
    id: string;
    court_id: string;
    sport: string;
    title: string;
    starts_at: string;
    spots: number;
    level: Level;
    note: string | null;
    host_id: string;
    host: { name: string } | null;
    match_players: { user_id: string; joined_at: string; profile: { name: string } | null }[];
  };
  const rows = await fetchAll<Row>(
    (a, b) =>
      db()
        .from('matches')
        .select(
          'id, court_id, sport, title, starts_at, spots, level, note, host_id, host:profiles!matches_host_id_fkey(name), match_players(user_id, joined_at, profile:profiles(name))',
        )
        .gte('starts_at', since())
        .order('starts_at')
        .range(a, b) as unknown as PromiseLike<{ data: Row[] | null; error: { message: string } | null }>,
    'Load matches',
  );
  return rows.map((r) => ({
    id: r.id,
    courtId: r.court_id,
    sport: r.sport as Sport,
    title: r.title,
    startsAt: ms(r.starts_at),
    spots: r.spots,
    level: r.level,
    ...(r.note ? { note: r.note } : {}),
    host: { id: r.host_id, name: name(r.host) },
    players: [...r.match_players]
      .sort((x, y) => ms(x.joined_at) - ms(y.joined_at))
      .map((p) => ({ id: p.user_id, name: name(p.profile) })),
  }));
}

export async function loadVotes(): Promise<Vote[]> {
  const rows = await fetchAll<{ court_id: string; topic: Topic; value: string; user_id: string }>(
    (a, b) => db().from('votes').select('court_id, topic, value, user_id').range(a, b),
    'Load votes',
  );
  return rows.map((r) => ({ courtId: r.court_id, topic: r.topic, value: r.value, userId: r.user_id }));
}

export const loaders = { members: loadMembers, checkIns: loadCheckIns, matches: loadMatches, votes: loadVotes };

/**
 * Calls onChange(table) whenever another phone (or this one) changes a table.
 * Realtime must use the signed-in user's token: with only the anon key, the
 * row-level security policies (signed-in users only) filter out every event.
 */
export async function subscribe(onChange: (table: Table) => void): Promise<() => void> {
  const { data } = await db().auth.getSession();
  if (data.session) await db().realtime.setAuth(data.session.access_token);
  const { data: auth } = db().auth.onAuthStateChange((_event, session) => {
    if (session) db().realtime.setAuth(session.access_token);
  });

  const map: Record<string, Table> = {
    memberships: 'members',
    check_ins: 'checkIns',
    matches: 'matches',
    match_players: 'matches',
    votes: 'votes',
  };
  let channel = db().channel('community');
  for (const table of Object.keys(map)) {
    channel = channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => onChange(map[table]));
  }
  channel.subscribe();
  return () => {
    auth.subscription.unsubscribe();
    db().removeChannel(channel);
  };
}

// ---------- writes ----------

/** Courts come from OSM; the database gets a copy the first time someone uses one. */
export async function ensureCourt(court: Court) {
  const { error } = await db()
    .from('courts')
    .upsert(
      { id: court.id, sport: court.sport, name: court.name ?? null, lat: court.lat, lon: court.lon },
      { onConflict: 'id', ignoreDuplicates: true },
    );
  fail(error, 'Save court');
}

export async function join(courtId: string) {
  const { error } = await db().from('memberships').insert({ court_id: courtId });
  if (error && !/duplicate/i.test(error.message)) fail(error, 'Join');
}

export async function leave(courtId: string, userId: string) {
  const { error } = await db().from('memberships').delete().eq('court_id', courtId).eq('user_id', userId);
  fail(error, 'Leave');
}

/** The server decides whether the check-in is verified (within 150 m); the position isn't stored. */
export async function checkIn(courtId: string, minutes: number, position: LatLon | null) {
  const { error } = await db().rpc('check_in', {
    p_court_id: courtId,
    p_minutes: minutes,
    p_lat: position?.lat ?? null,
    p_lon: position?.lon ?? null,
  });
  fail(error, 'Check in');
}

export async function checkOut() {
  const { error } = await db().rpc('check_out');
  fail(error, 'Check out');
}

export async function createMatch(input: NewMatch) {
  const { error } = await db().from('matches').insert({
    court_id: input.courtId,
    sport: input.sport,
    title: input.title,
    starts_at: iso(input.startsAt),
    spots: input.spots,
    level: input.level,
    note: input.note ?? null,
  });
  fail(error, 'Create match');
}

export async function joinMatch(matchId: string) {
  const { error } = await db().from('match_players').insert({ match_id: matchId });
  fail(error, 'Join match');
}

/** Leaving as the host cancels the match. */
export async function leaveMatch(matchId: string, userId: string, isHost: boolean) {
  const { error } = isHost
    ? await db().from('matches').delete().eq('id', matchId)
    : await db().from('match_players').delete().eq('match_id', matchId).eq('user_id', userId);
  fail(error, 'Leave match');
}

/** value null takes your vote back. */
export async function vote(courtId: string, topic: Topic, value: string | null, userId: string) {
  const { error } =
    value == null
      ? await db().from('votes').delete().eq('court_id', courtId).eq('topic', topic).eq('user_id', userId)
      : await db()
          .from('votes')
          .upsert({ court_id: courtId, topic, value, user_id: userId, updated_at: new Date().toISOString() }, { onConflict: 'court_id,topic,user_id' });
  fail(error, 'Vote');
}

export async function registerPushToken(token: string) {
  const { error } = await db().rpc('register_push_token', { p_token: token });
  fail(error, 'Register push token');
}
