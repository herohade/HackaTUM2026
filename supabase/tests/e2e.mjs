// End-to-end test against a local Supabase stack, using the same supabase-js
// calls (select strings, RPCs, upserts) as mobile/src/features/community/backend.ts.
// Keep the two in sync when you change queries.
//
// Usage (repo root, after `npx supabase start` and `cd mobile && npm install`):
//   node supabase/tests/e2e.mjs <API URL> <anon/publishable key>     (both from `npx supabase status`)
import { createRequire } from 'node:module';
const require = createRequire(new URL('../../mobile/package.json', import.meta.url));
const { createClient } = require('@supabase/supabase-js');

const [url, anonKey] = process.argv.slice(2);
const client = () => createClient(url, anonKey, { auth: { persistSession: false } });
let failures = 0;
const ok = (name, cond, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? `  (${extra})` : ''}`);
  if (!cond) failures++;
};

const a = client();
const b = client();
const { data: sa, error: ea } = await a.auth.signInAnonymously();
const { data: sb } = await b.auth.signInAnonymously();
ok('anonymous sign-in', !ea && sa.user && sb.user, ea?.message);
const A = sa.user.id;
const B = sb.user.id;

const { data: prof } = await a.from('profiles').select('name').eq('id', A).maybeSingle();
ok('profile created on sign-in', prof?.name?.startsWith('Player '), prof?.name);
ok('rename', !(await a.from('profiles').update({ name: 'Anna' }).eq('id', A)).error);

// Realtime: B listens for check-ins (like the app's subscribe()).
const events = [];
// Like backend.subscribe(): realtime needs the user's token, or RLS hides every event.
await b.realtime.setAuth(sb.session.access_token);
const channel = b
  .channel('community')
  .on('postgres_changes', { event: '*', schema: 'public', table: 'check_ins' }, (p) => events.push(p));
await new Promise((resolve) => channel.subscribe((status) => status === 'SUBSCRIBED' && resolve()));

const court = { id: `table_tennis-node-${Date.now()}`, sport: 'table_tennis', name: 'Test table', lat: 48.15, lon: 11.56 };
const up = (c) => c.from('courts').upsert({ ...court }, { onConflict: 'id', ignoreDuplicates: true });
ok('ensureCourt', !(await up(a)).error, (await up(a)).error?.message);
ok('ensureCourt again (other user)', !(await up(b)).error);

ok('join', !(await b.from('memberships').insert({ court_id: court.id })).error);
const dup = await b.from('memberships').insert({ court_id: court.id });
ok('join twice → duplicate error (app ignores it)', /duplicate/i.test(dup.error?.message ?? ''), dup.error?.message);

const ci = await a.rpc('check_in', { p_court_id: court.id, p_minutes: 60, p_lat: 48.1503, p_lon: 11.56 });
ok('check_in rpc', !ci.error && ci.data?.verified === true, ci.error?.message ?? `verified=${ci.data?.verified}`);

// Same select as loadCheckIns()
const since = new Date(Date.now() - 30 * 86400000).toISOString();
const loaded = await b
  .from('check_ins')
  .select('id, court_id, user_id, created_at, until, verified, profile:profiles(name)')
  .gte('created_at', since)
  .order('created_at')
  .range(0, 999);
const mine = loaded.data?.find((r) => r.court_id === court.id);
ok('loadCheckIns embeds the name', mine?.profile?.name === 'Anna', loaded.error?.message ?? JSON.stringify(mine?.profile));

const m = await a.from('matches').insert({
  court_id: court.id, sport: 'table_tennis', title: 'Round the table',
  starts_at: new Date(Date.now() + 3600000).toISOString(), spots: 2, level: 'casual', note: null,
});
ok('createMatch', !m.error, m.error?.message);
const matches = await b
  .from('matches')
  .select('id, court_id, sport, title, starts_at, spots, level, note, host_id, host:profiles!matches_host_id_fkey(name), match_players(user_id, joined_at, profile:profiles(name))')
  .gte('starts_at', since)
  .order('starts_at')
  .range(0, 999);
const match = matches.data?.find((x) => x.court_id === court.id);
ok('loadMatches embeds host and players', match?.host?.name === 'Anna' && match.match_players.length === 1, matches.error?.message ?? JSON.stringify(match));
ok('joinMatch', !(await b.from('match_players').insert({ match_id: match.id })).error);
const c = client();
await c.auth.signInAnonymously();
const full = await c.from('match_players').insert({ match_id: match.id });
ok('full match rejected', /full/i.test(full.error?.message ?? ''), full.error?.message);
ok('leaveMatch (player)', !(await b.from('match_players').delete().eq('match_id', match.id).eq('user_id', B)).error);

const voteUp = (value) => a.from('votes').upsert({ court_id: court.id, topic: 'access', value, user_id: A, updated_at: new Date().toISOString() }, { onConflict: 'court_id,topic,user_id' });
ok('vote', !(await voteUp('public')).error);
ok('change vote', !(await voteUp('private')).error);
const votes = await b.from('votes').select('court_id, topic, value, user_id').eq('court_id', court.id);
ok('votes readable, one per person', votes.data?.length === 1 && votes.data[0].value === 'private', JSON.stringify(votes.data));
ok('take vote back', !(await a.from('votes').delete().eq('court_id', court.id).eq('topic', 'access').eq('user_id', A)).error);

ok('register_push_token', !(await b.rpc('register_push_token', { p_token: `ExponentPushToken[test-${Date.now()}]` })).error);
const others = await a.from('push_tokens').select('*');
ok("can't read others' push tokens", others.data?.length === 0);

ok('check_out', !(await a.rpc('check_out')).error);
const forged = await a.from('check_ins').insert({ court_id: court.id, user_id: A, until: new Date().toISOString(), verified: true });
ok("can't insert a verified check-in directly", !!forged.error, forged.error?.message);

await new Promise((r) => setTimeout(r, 1500));
ok('realtime delivered check-in changes', events.some((e) => e.eventType === 'INSERT'), `${events.length} events`);

ok('host cancels match', !(await a.from('matches').delete().eq('id', match.id)).error);
await b.removeChannel(channel);
console.log(failures === 0 ? '\nAll end-to-end checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures ? 1 : 0);
