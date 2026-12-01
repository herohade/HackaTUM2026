# Meetball

<img src="mobile/assets/images/logo-mark.png" alt="Meetball logo: an orange ball with a white headband" width="160">

**Meetball turns Munich's free public ping-pong tables, hoops and pitches into home spots where neighbours meet and play.** Munich has these courts in every district, but if you come alone you rarely find a game, and you can't see whether anyone is there. Meetball shows where people are playing right now, pairs you with someone at the court, and scores showing up for your district team instead of rewarding only the best players.

Built at HackaTUM 2026 for the City of Munich challenge "Happy vibes Munich".

> **Every table gets its Stammtisch.**

## Features

- **Map of every public court in Munich.** Table tennis, streetball, football, volleyball, beach volleyball, tennis, skate and boules, from OpenStreetMap and the city's playground list. Zoomed out, courts group into count bubbles. Courts where people are playing now stand out, and each court shows the district team that played there most this week. Search and sport filters; directions to a court.
- **Check in at a court.** Your phone's position must be within 150 m of the court. The server decides whether a check-in is verified and never stores the position. Members of the court get a push notification.
- **Find a buddy.** After a check-in, the app asks someone else at the court to play (20 seconds to answer). If nobody is there, it shows the nearest court with people and the court's weekly open hour.
- **Games with two-sided confirmation.** Both players enter the score. Different scores lead to "Scores do not match": play a decider, fix your score, or count it as friendly. There is no auto-confirm; a game left unanswered for 24 hours counts as "played, no result". Friendly games need no confirmation.
- **Home spot community.** Pick a home spot when you sign up. Each court has its regulars, a wall with notes and repair reports, votes on who can play there and opening hours, photos (from OpenStreetMap or uploaded by members), scheduled matches you can create and join, a weekly open hour and a weekly shared goal.
- **Hosts.** A spot's most active regulars this season become hosts. Host tools set the open hour, pin a note, welcome newcomers and check repair reports.
- **Two currencies, fair play.** Coins come from every game and buy cosmetics in the shop. Community points feed the ranks and reward variety, so two friends can't farm the leaderboard (see [Fair play](#fair-play)).
- **Ranks, seasons and quests.** Ranks at three levels: your spot's regulars, the spots in your district, and Munich's 25 districts. Seasons last four weeks, then reset. Weekly quests.
- **Weekly recap.** A Monday summary for your district and home spot: visits, new buddies, spots held, the busiest spot.
- **Accounts.** Sign up and log in with email and password. Guests can look at the map without an account.
- **A mascot** walks you through onboarding and keeps you company during a game: Kindl by default, or the ball from the app icon (a build setting, see `deploy/PRODUCTION.md`).

### Fair play

Two friends could climb a leaderboard by playing only each other. Meetball stops that without a skill rating:

- Coins come from every game, including the tenth one with your best friend. They are for looks only.
- Community points reward variety. Against the same opponent in one week, the first game gives full points, the second half, and later games none (reset every Monday). The first game ever with someone gives a "new buddy" bonus. Playing someone on their first visit gives a welcome bonus.
- A game only counts when both players were checked in at the court and both confirmed the same score. There is a daily cap.
- The ranks count breadth (different opponents and spots), not wins.

The rules and their numbers live in one file: `mobile/src/features/points/rules.ts`.

## Tech stack

- **App:** [Expo](https://expo.dev) SDK 58, React Native, TypeScript, Expo Router, `@maplibre/maplibre-react-native` (OpenFreeMap tiles, no API key) with `supercluster`, TanStack Query, Expo Notifications.
- **Backend:** Node 22 (built-in `node:sqlite` and TypeScript support), SQLite, WebSocket (`ws`) for live updates, Expo push. No other runtime dependencies.
- **Data:** OpenStreetMap via the Overpass API, and the City of Munich's open playground data.
- **Deploy and CI:** Docker image on GitHub Container Registry, GitHub Actions.

## Quick start

You need Node 22.18 or newer and the **Expo Go** app on your phone (iOS or Android).

**App only (demo mode).** Without a backend the app runs in demo mode: everything stays on the phone, with made-up players and activity.

```bash
cd mobile
npm install
npx expo start      # scan the QR code with Expo Go; the phone must be on the same network
```

**With the backend**, so several phones share check-ins, games and communities:

```bash
cd server
npm install
npm run dev         # port 8787; prints a line like EXPO_PUBLIC_API_URL=http://192.168.1.20:8787
```

Put that line into `mobile/.env.local` (template: `mobile/.env.example`), then restart Expo with a clean cache: `cd mobile && npx expo start -c`. Leave `EXPO_PUBLIC_API_URL` empty to go back to demo mode.

To fill the courts around Marienplatz with demo players: `cd server && npm run seed`. Backend settings, routes and seeding are in [server/README.md](server/README.md).

Tips:

- If the phone can't reach the laptop (eduroam blocks device-to-device traffic), use a phone hotspot or `npx expo start --tunnel`.
- `npm run web` works too, but the map is phone-only; the web shows a list of courts instead.
- Feature flags: Profile → *Developer settings*. Add new ones in `mobile/src/features/flags/flags.ts`.

## Project structure

```
mobile/                    Expo app
  src/app/                 Screens (Expo Router: one file per route)
    (tabs)/                Play (home), Map, Ranks
    court/[id].tsx         A court's community page
    request/, game/,       Buddy found, game on, enter result, scores do not match
      result/, dispute/
    welcome, login, signup, intro, onboarding/   Sign-in and onboarding
    profile/, wallet, shop, recap, host-tools/, goal/, matches/, notifications, ...
  src/features/<area>/     Logic: courts, community, games, points, coins, spot, auth, ...
  src/components/          Shared UI
  src/theme/tokens.ts      Colours, spacing, type
  src/data/                Bundled court snapshot (built by npm run fetch-courts)
  src/lib/api.ts           Backend client (EXPO_PUBLIC_API_URL)
  scripts/                 Court data fetch and rule checks run in CI
server/                    Backend: Node + SQLite + WebSocket (see server/README.md)
deploy/                    docker-compose.yml for running the backend on a server
design/                    Design mockups and their inventory
.github/workflows/ci.yml   CI
```

Useful scripts in `mobile/`: `npm run typecheck`, `npm run lint`, `npm run fetch-courts` (refresh the bundled court data), and `npm run check-points`, `check-clusters`, `check-resume` (rule checks). In `server/`: `npm test`, `npm run typecheck`, `npm run seed`.

## Deployment

The backend is published as a Docker image, `ghcr.io/herohade/hackatum2026-server` (amd64 and arm64), and runs with `deploy/docker-compose.yml` behind your own HTTPS reverse proxy. Build the app with `EXPO_PUBLIC_API_URL` set to your server's address. Setup, proxy config and backups: [deploy/README.md](deploy/README.md).

**CI** (`.github/workflows/ci.yml`) runs on every pull request, only for the parts it touches: server typecheck and tests; app typecheck, lint and rule checks. Pushes to `master` and `v*` tags also scan the server image for vulnerabilities and push it to GHCR.

## Android app releases

GitHub Actions builds a signed APK (`.github/workflows/android-release.yml`) and attaches it to a GitHub Release; that release page is the link to share. Package name: `de.herohade.meetball`. iOS isn't set up (it needs a paid Apple Developer account).

**Releasing a new version**

1. In `mobile/app.json`, bump `version` (e.g. `1.0.1`) and `android.versionCode` (+1; Android refuses to install a lower one). Merge.
2. Tag the merged commit; the tag must match `version`:
   ```sh
   git fetch origin && git tag app-v1.0.1 origin/master && git push origin app-v1.0.1
   ```
3. The APK appears under *Releases*. People install it over the old one and keep their data. Android asks once to allow installs from the browser or Files app; Play Protect may warn about an unknown developer (*More details → Install anyway*).

**The signing key**

Android only installs an update over an existing app when both are signed with the same key. Every release is signed with our upload key (`meetball-upload.jks`, alias `upload`, one password for the keystore and the key):

- **It lives in the team's password manager** (the `.jks` file as an attachment, the password in the entry) and, for CI, in the repository secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`. GitHub can't show a secret again, so the password manager is the only copy you can read. Never commit it (`*.jks` is gitignored).
- **If it's lost**, no update can replace the installed app: everyone has to uninstall and reinstall. If the app ever goes to Google Play, Play also knows us by this key.
- **Day to day you don't need it**: the workflow uses the secrets. You need the file and password only to build a signed APK on your own machine, or to set up the secrets again (e.g. after moving the repo). Both are described in [deploy/PRODUCTION.md](deploy/PRODUCTION.md).

The workflow runs only while the repository variable `ANDROID_RELEASE_ENABLED` is `true`; `API_URL` (the backend baked into the app) is also a repository variable.

## Data sources and credits

| Source | What it gives | Licence |
| --- | --- | --- |
| [OpenStreetMap](https://www.openstreetmap.org) via Overpass | Courts and pitches for all eight sports, including table-tennis tables tagged in several ways | © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright) |
| [Öffentliche Spielplätze München](https://opendata.muenchen.de/dataset/oeffentliche-spielplaetze-muenchen) (Landeshauptstadt München, Baureferat) | Playgrounds with table tennis | [dl-de/by-2-0](https://www.govdata.de/dl-de/by-2-0); we filter it to table tennis and merge it with OpenStreetMap |

Both sources are merged by `buildCourts` in `mobile/src/features/courts/osm.ts`; a city playground within 100 m of an OpenStreetMap table counts as the same place. The app loads the court list from the backend (`GET /courts`), which caches OpenStreetMap's answer and refreshes it in the background at most once a day; without a backend it asks Overpass directly and shows the bundled snapshot (`mobile/src/data/*.json`, a database derived from OpenStreetMap and available under the ODbL) meanwhile. The credits are in `SOURCE_CREDITS` and `MAP_CREDIT` in the same file and are shown wherever court data appears.

Coverage on 2026-11-28: 517 table-tennis spots in and around Munich (682 counted tables at 462 spots, plus 55 playgrounds with table tennis but no table count). Compared with the crowd-sourced pingpongmap.net, 57.7% of its spots have one of ours within 100 m, up from 51.2% with OpenStreetMap pitches alone. Most of the rest is in no open source we may use.

## Licence

The code is under the [MIT licence](LICENSE). The court data in `mobile/src/data/*.json` is not: it keeps the licences in the table above (OpenStreetMap under the ODbL, the City of Munich playgrounds under dl-de/by-2-0). The mascots and the app icon are the team's own artwork and are not covered by the MIT licence.

## Open work

- The server keeps accounts, check-ins, memberships, matches, votes, photos, buddy requests and games. Community points are scored on the phone. Shop purchases and settings are kept on the phone per account and survive a restart, but don't follow you to another phone; open hours, the spot wall and the notification feed are in memory and reset on restart. Coins are worked out from the shared check-ins and games.
- The weekly recap uses text templates; an AI-written recap and a weekly server job to send it are not built.
- Password reset sends no email yet. "Delete my account and data" on the profile deletes the account on the server (`POST /me/delete`).
- "Continue with Google" has no OAuth client yet.
- Repair reports stay in the app; they are not sent to the city.
- Push to phones needs an EAS project id (`cd mobile && npx eas-cli init`); Android push needs a development build. In-app notifications work without it.
- A court's district comes from the nearest hand-placed district centre, not the official boundaries.

## Contributing

Four people work on this at once, so never commit to `master`: branch from the latest `origin/master`, rebase before pushing (no merge commits) and open a pull request. Before pushing, run `cd mobile && npm run typecheck && npm run lint` (and `cd server && npm test && npm run typecheck` for backend changes). Add app packages with `npx expo install <pkg>` so versions match the Expo SDK. More rules: [CLAUDE.md](CLAUDE.md) and [mobile/AGENTS.md](mobile/AGENTS.md).
