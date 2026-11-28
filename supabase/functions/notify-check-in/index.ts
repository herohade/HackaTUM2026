// Supabase Edge Function: tell a court's members that someone checked in.
//
// Triggered by a Database Webhook on INSERT into public.check_ins (see
// supabase/README.md). Sends Expo push notifications to every member of the
// court except the person who checked in. Only verified check-ins notify, so
// nobody can spam a community from their sofa.
import { createClient } from 'npm:@supabase/supabase-js@2';

type CheckInRow = { id: string; court_id: string; user_id: string; verified: boolean };
type WebhookPayload = { type: 'INSERT' | 'UPDATE' | 'DELETE'; table: string; record: CheckInRow | null };

const EMOJI: Record<string, string> = {
  table_tennis: '🏓',
  basketball: '🏀',
  soccer: '⚽',
  beachvolleyball: '🏐',
  volleyball: '🏐',
  tennis: '🎾',
  skateboard: '🛹',
  boules: '⚪',
};
const LABEL: Record<string, string> = {
  table_tennis: 'Table tennis',
  basketball: 'Basketball',
  soccer: 'Football',
  beachvolleyball: 'Beach volleyball',
  volleyball: 'Volleyball',
  tennis: 'Tennis',
  skateboard: 'Skate spot',
  boules: 'Boules',
};

// Overridable only so tests can point at a mock instead of Expo.
const PUSH_URL = Deno.env.get('EXPO_PUSH_URL') ?? 'https://exp.host/--/api/v2/push/send';

Deno.serve(async (req) => {
  // Optional shared secret, set with `supabase secrets set WEBHOOK_SECRET=...`
  // and sent by the webhook as the `x-webhook-secret` header.
  const secret = Deno.env.get('WEBHOOK_SECRET');
  if (secret && req.headers.get('x-webhook-secret') !== secret) {
    return new Response('Forbidden', { status: 403 });
  }

  const payload = (await req.json()) as WebhookPayload;
  const rec = payload.record;
  if (payload.type !== 'INSERT' || payload.table !== 'check_ins' || !rec?.verified) {
    return Response.json({ skipped: true });
  }

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  const [{ data: court }, { data: who }, { data: members, error }] = await Promise.all([
    admin.from('courts').select('name, sport').eq('id', rec.court_id).single(),
    admin.from('profiles').select('name').eq('id', rec.user_id).single(),
    admin.from('memberships').select('user_id').eq('court_id', rec.court_id).neq('user_id', rec.user_id),
  ]);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const memberIds = (members ?? []).map((m) => m.user_id);
  if (memberIds.length === 0) return Response.json({ sent: 0 });

  const { data: tokens } = await admin.from('push_tokens').select('token').in('user_id', memberIds);
  const sport = court?.sport ?? '';
  const courtName = court?.name ?? LABEL[sport] ?? 'your court';
  const messages = (tokens ?? []).map((t) => ({
    to: t.token,
    title: `${EMOJI[sport] ?? '📍'} ${who?.name ?? 'Someone'} is at ${courtName}`,
    body: 'Just checked in. Head over and play.',
    data: { courtId: rec.court_id },
    sound: 'default',
  }));

  // Expo accepts up to 100 messages per request.
  let sent = 0;
  for (let i = 0; i < messages.length; i += 100) {
    const res = await fetch(PUSH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(messages.slice(i, i + 100)),
    });
    if (res.ok) sent += Math.min(100, messages.length - i);
    else console.error('Expo push failed', res.status, await res.text());
  }
  return Response.json({ sent });
});
