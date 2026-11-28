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

Put the `EXPO_PUBLIC_API_URL=…` line into `mobile/.env.local`, then restart Expo with a clean cache: `cd mobile && npx expo start -c`. The app's You tab should say "Online".

- Phones must be on the same network as the laptop. Some networks (eduroam) block phone-to-laptop traffic; use a phone hotspot instead.
- If the laptop's IP changes, update `.env.local` and restart Expo with `-c`.
- Settings: `PORT` (8787), `HOST` (0.0.0.0), `DB_PATH`, `PHOTOS_DIR`.
- Start from scratch: stop the server and delete `server/data/`. Phones create a new account automatically.

## What it does

| Route | What |
| --- | --- |
| `POST /auth/anonymous` | New anonymous account → `{ user, token }`. Max 30 per IP per hour. |
| `GET /me`, `POST /me/name` | Who you are; change your display name |
| `GET /state?tables=members,checkIns,matches,votes,photos` | Community data (check-ins and matches from the last 30 days) |
| `POST /courts` | Copy of an OSM court the first time someone uses it. First writer wins, so a court can't be moved later. |
| `POST`/`DELETE /courts/:id/members` | Join / leave a court's community |
| `POST /check-ins`, `POST /check-out` | Check in with the phone's position; the server decides **verified** (within 150 m). The position is never stored. |
| `POST /matches`, `POST`/`DELETE /matches/:id/players` | Host / join / leave a match. Full matches answer 409. The host leaving cancels it. |
| `PUT /votes` | Vote on access or opening hours (`value: null` takes it back) |
| `POST /courts/:id/photos` | Members add a photo (`{ data: base64 }`): only real JPEG/PNG, max 2 MB, 10 per person per hour |
| `GET /photos/:id` | The photo file (public by its unguessable id, so the app's image view can load it) |
| `DELETE /photos/:id` | Remove your own photo (the file is deleted too) |
| `POST /push-tokens` | Register the phone's Expo push token |
| `GET /health` | Liveness check |
| `WS /realtime?token=…` | Sends `{"type":"changed","tables":[…]}` after every change; the app reloads those tables |

Every route except `/auth/anonymous` and `/health` needs `Authorization: Bearer <token>`. You can only change your own data.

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

- Plain HTTP on the local network, no TLS. Anyone on the same network who knows the address can use the API, but only through anonymous accounts and the rules above.
- One process, one SQLite file. Back it up by copying `server/data/` while the server is stopped.
