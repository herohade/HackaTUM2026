# Backend (Supabase)

Postgres database, anonymous sign-in, realtime updates and push notifications for the app.
Without it the app runs in demo mode (made-up activity, nothing shared), so you only need this to share data between phones.

```
supabase/
  config.toml                         CLI config (local dev + deploy)
  migrations/*_community.sql          Tables, rules (row-level security), check-in logic
  functions/notify-check-in/index.ts  Sends push notifications to a court's members
```

## What's in the database

| Table | What it holds |
| --- | --- |
| `profiles` | One per (anonymous) user: display name. Created automatically on sign-in. |
| `courts` | Copy of an OSM court the first time someone uses it (id, sport, name, position). |
| `memberships` | Who joined which court's community. |
| `check_ins` | Who was at which court when, and whether it was **verified** (phone within 150 m). |
| `matches`, `match_players` | Planned games and who plays. The host is added automatically; full matches reject new players. |
| `votes` | Votes on access and opening hours. One per person, court and question. |
| `push_tokens` | Expo push tokens; only the server can read them all. |

Rules, enforced by the database:
- Everyone signed in can read community data; you can only change your own rows.
- Check-ins go through `check_in()`, which checks the distance to the court on the server. **The phone's position is never stored.**
- Votes only accept known values; check-ins last 15 minutes to 4 hours.

## Set up the hosted project (once, ~10 min)

1. Create a project at [supabase.com](https://supabase.com), region **Frankfurt (eu-central-1)**.
2. **Authentication → Sign In / Providers:** turn on **Allow anonymous sign-ins**.
3. **SQL Editor:** paste the whole `migrations/*_community.sql` file and run it.
   Or with the CLI: `npx supabase login && npx supabase link --project-ref <ref> && npx supabase db push`.
4. **Project Settings → API:** copy the Project URL and the `anon` public key into `mobile/.env.local`:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon key>
   ```
   `.env.local` is git-ignored. Share the values with the team privately. **Never** put the `service_role` key in the app or in git.
5. Restart Expo with a clean cache: `cd mobile && npx expo start -c`. The You tab now says "Online".

## Push notifications (optional, for the demo with several phones)

In-app notifications already work while the app is open. For real push to members' phones:

1. Deploy the function: `npx supabase functions deploy notify-check-in`
2. **Database → Webhooks → Create:** table `check_ins`, event **Insert**, type **Supabase Edge Function** → `notify-check-in`. Add the HTTP header `Authorization: Bearer <service_role key>` if the dashboard doesn't add it for you.
   - Optional hardening: `npx supabase secrets set WEBHOOK_SECRET=<random>` and send it as the `x-webhook-secret` header.
3. Give the app an EAS project id once: `cd mobile && npx eas-cli init` (writes it into `app.json`).
4. Phones register their push token when you join a court and allow notifications.
   - **iOS:** works in Expo Go.
   - **Android:** Expo Go can't receive remote push; use a dev build (`npx eas-cli build --profile development --platform android`).

## Run it locally (Docker)

```bash
npx supabase start -x studio,imgproxy,storage-api,logflare,vector,mailpit,supavisor,edge-runtime,postgres-meta
npx supabase status          # prints the local API URL and anon key for mobile/.env.local
npx supabase db reset        # re-runs the migrations from scratch
npx supabase stop
```

On a phone, use your laptop's LAN IP instead of `127.0.0.1` in `EXPO_PUBLIC_SUPABASE_URL`.

End-to-end test (two anonymous users: sign-in, check-ins, matches, votes, rules, realtime):

```bash
node supabase/tests/e2e.mjs http://127.0.0.1:54321 <publishable/anon key from `npx supabase status`>
```

## Changing the schema

Add a new file in `migrations/` (`npx supabase migration new <name>`); never edit one that's already been applied to the hosted project. Then `npx supabase db push`.
