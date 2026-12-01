# Backend (Node + SQLite)

Runs on one laptop and lets every phone share check-ins, communities, matches, votes and leaderboards, with live updates and push notifications.
The data is a single SQLite file, `server/data/munich-sports.db`, plus uploaded court photos in `server/data/photos/`.

Without the backend the app runs in demo mode (made-up activity, nothing shared).

## Run it

Needs Node 22.18 or newer (for the built-in `node:sqlite` and TypeScript support).

```bash
cd server
npm install
npm start
```

It prints the address phones should use, for example:

```
Munich sports backend running (SQLite: …/server/data/munich-sports.db)
  This computer: http://localhost:8787
  Phones:        EXPO_PUBLIC_API_URL=http://192.168.1.20:8787
```

Put the `EXPO_PUBLIC_API_URL=…` line into `mobile/.env.local`, then restart Expo with a clean cache: `cd mobile && npx expo start -c`. The app's Developer settings (Profile, app info) show the backend it talks to.

- Phones must be on the same network as the laptop. Some networks (eduroam) block phone-to-laptop traffic; use a phone hotspot instead.
- If the laptop's IP changes, update `.env.local` and restart Expo with `-c`.
- Settings: `PORT` (8787), `HOST` (0.0.0.0), `DB_PATH`, `PHOTOS_DIR`, `TRUST_PROXY` (`1` or `cloudflare` behind a reverse proxy: rate limits use the forwarded client IP; see `deploy/README.md`), `PHOTOS_MAX_MB` (1024: disk budget for all photos), `ALLOW_ANONYMOUS=1` (switches `POST /auth/anonymous` on), `EXPO_PUSH_URL` (tests point it at a mock).
- Start from scratch: stop the server and delete `server/data/`. Phones create a new account automatically.

## What it does

| Route | What |
| --- | --- |
| `POST /auth/signup` | Email account (`{ name, email, password }`) → `{ user, token }`. Max 30 per IP per hour. |
| `POST /auth/login` | `{ email, password }` → `{ user, token }`: a new session, other phones stay signed in. Max 20 per IP and 10 per email per 15 minutes. |
| `POST /auth/logout` | Ends this phone's session. A session also ends by itself after 90 days without use |
| `POST /me/delete` | Deletes your account and everything in it; email accounts send `{ password }` |
| `POST /auth/anonymous` | New anonymous account → `{ user, token }`. Off unless `ALLOW_ANONYMOUS=1` (the tests switch it on); the app signs up with an email. Max 30 per IP per hour. |
| `GET /me`, `POST /me/name`, `POST /me/home`, `POST /me/avatar` | Who you are; change your display name, home spot, avatar colour |
| `GET /state?tables=members,checkIns,matches,votes,photos,buddyRequests,games` | Community data (check-ins, matches, games from the last 30 days; buddy requests only your own) |
| `GET /courts` | The court list for the map (no token): OpenStreetMap's answer, cached in SQLite and refreshed in the background at most once a day |
| `POST /courts` | Copy of an OSM court the first time someone uses it. First writer wins, so a court can't be moved later. |
| `POST`/`DELETE /courts/:id/members` | Join / leave a court's community |
| `POST /check-ins`, `POST /check-out` | Check in with the phone's position; the server decides **verified** (within 150 m). The position is never stored. |
| `POST /matches`, `POST`/`DELETE /matches/:id/players` | Host / join / leave a match. Full matches answer 409. The host leaving cancels it. |
| `POST /buddy-requests`, `POST /buddy-requests/:id/accept`, `.../decline` | Ask someone at a court for a 1v1; it expires after 20 s. Accepting creates the game. |
| `POST /games/:id/score`, `/friendly`, `/cancel`, `/decider` | Players enter the result (ranked once both agree), make it a friendly, cancel it before any result, or start a decider after a dispute |
| `PUT /votes` | Vote on access or opening hours (`value: null` takes it back) |
| `POST /courts/:id/photos` | Members add a photo (`{ data: base64 }`): only real JPEG/PNG, max 2 MB, 10 per person per hour |
| `GET /photos/:id` | The photo file (public by its unguessable id, so the app's image view can load it) |
| `DELETE /photos/:id` | Remove your own photo (the file is deleted too) |
| `POST /push-tokens` | Register the phone's Expo push token |
| `GET /health` | Liveness check |
| `WS /realtime?token=…` | Sends `{"type":"changed","tables":[…]}` after every change; the app reloads those tables |

Every route except `/auth/signup`, `/auth/login`, `/auth/anonymous`, `GET /courts`, `GET /photos/:id` and `/health` needs `Authorization: Bearer <token>`. You can only change your own data.

**Court cache.** Every app start used to send the full Overpass query from the phone (17–46 s, and the public server asks an app's users for under ~100 queries a day). Now `GET /courts` answers from one cached row in SQLite (`courts_cache`), and a background refresh asks Overpass at most once a day. Until the first refresh lands (or for good, if Overpass is unreachable) it serves the snapshot bundled in `mobile/src/data/`, so the app is never without courts. The refresh also copies each court into the `courts` table, so its foreign keys resolve without a `POST /courts` first. The data comes from the same functions as the app's (`mobile/src/features/courts/osm.ts`), which the Docker image ships (build context: repository root).

**Push:** after a verified check-in, the server sends an Expo push to every other member of that court. For phones to get push tokens, give the app an EAS project id once: `cd mobile && npx eas-cli init`. iOS works in Expo Go; Android needs a development build, because Expo Go can't receive push there. Without push, the app still shows in-app notifications while it's open.

## Demo data

No real players yet? Fill the courts around a point with demo players: memberships, 30 days of visits (leaderboards), people playing right now (heat on the map), past and upcoming matches, and votes.

```bash
npm run seed                          # 1000 players at ~80 courts around Marienplatz
npm run seed -- --players 200         # fewer players (about 12 per court)
npm run seed -- --online 150          # how many are playing right now (default 4%)
npm run seed -- --near 48.265,11.671  # around another point (lat,lon)
npm run seed -- --remove              # remove all demo data
```

Running it again replaces the earlier demo data. Demo players' ids start with `demo-` and nobody can sign in as them; real accounts are never touched. Reload the app afterwards. "Playing right now" lasts up to about 1.5 hours, so seed again shortly before a demo.

## Tests

```bash
npm test          # HTTP + WebSocket end to end, in-memory database, mock push service
npm run typecheck
```

## Limits (fine for a hackathon)

- Plain HTTP on the local network, no TLS. Anyone on the same network who knows the address can use the API, but only through their own account and the rules above. For a public server, use `deploy/` behind an HTTPS reverse proxy.
- One process, one SQLite file. Back it up by copying `server/data/` while the server is stopped.
