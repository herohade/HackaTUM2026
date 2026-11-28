# Meetball – HackaTUM 2026

<img src="mobile/assets/images/logo-mark.png" alt="Meetball logo: an orange ball with a white headband" width="160">

**Meetball** is a mobile app for finding sport places in Munich and meeting people to play with (City of Munich challenge).

> **Every table gets its Stammtisch.**

A city game that turns Munich's free public ping-pong tables, hoops and pitches into home spots where neighbours meet and play. Each court becomes a small community with its own regulars. Every visit and every game scores for your team, and the city gets a live map of which spots are alive.

Built for the City of Munich challenge **"Happy vibes Munich"** at HackaTUM. The name is not decided yet; see the [name shortlist](#name-shortlist).

**How it differs from existing apps:** apps like Pongmasters help keen players find matches and climb a ranking. This game rewards showing up, scores for teams, covers every public court, and runs on the city's own open data.

## Contents

- [Problem](#problem)
- [Solution](#solution)
- [Features](#features)
- [Fair play: no farming the leaderboard](#fair-play-no-farming-the-leaderboard)
- [Competition](#competition)
- [Evidence](#evidence)
- [Added value](#added-value)
- [Weekend MVP](#weekend-mvp)
- [Risks and open questions](#risks-and-open-questions)
- [Name shortlist](#name-shortlist)
- [Development](#development): repo layout, getting started, conventions

## Problem

Munich has free ping-pong tables and basketball hoops in every district, but they mostly serve people who arrive with their own partner. If you come alone, you rarely find a game, and you can't know where or when others are playing.

At the same time, many residents find it hard to meet people. In a Bertelsmann study, 51% of young adults in Germany reported being at least moderately lonely. Newcomers and students feel this most.

The courts are there and the people are there. What is missing is a reason and a moment to play with strangers.

### Pain points

- **No visibility.** You can't see whether anyone is at a court before you go.
- **Awkward first step.** Asking strangers to play feels uncomfortable.
- **Fear of being outclassed.** Beginners stay away because they expect to lose.
- **No equipment.** Without your own paddle or ball you can't play at all.
- **Existing apps reward skill.** They rank individual players, which suits people who already play and gives everyone else no reason to show up.
- **No shared moment.** Without a fixed time, the few people who would play never meet each other.

## Solution

The game has three levels, from small and warm to city-wide.

1. **The home spot is the community.** Each table or court has its regulars, a nickname they choose, a weekly open hour and a small wall for notes and photos. In German this is the *Stammplatz*, echoing the pub *Stammtisch*.
2. **The team is the scoreboard.** Spots add up to a district total. Schools, flat-shares, companies and clubs can also form their own teams.
3. **The city is the season.** One map, a season of three to six weeks, a reset, and a small award at the end.

### How one visit works

1. Scan the code on the table. A web page opens; no install is needed.
2. Tap once to check in. Others can now see the spot is live.
3. Play. For a ranked game, both players confirm the result on the spot.
4. Your visit and your game score for your home spot and your team.
5. On Monday, an AI reporter publishes a short recap of the week.

### Wording

We avoid the word "zones". It sounds administrative, and in Munich it already means transit fare zones. Members are "regulars", so people who come to watch and chat belong too.

## Features

### Core

- **City map of spots.** Tables, hoops and pitches from the city's open playground data, which includes coordinates and tags such as table tennis and streetball.
- **One-tap check-in** from a code on the table, showing who is playing now.
- **Coloured map.** Each spot shows the team that played there most this week.
- **Several sports from day one:** table tennis and streetball, later pitches and calisthenics.

### Community

- **Home spot.** Your first check-in at a spot makes you a regular there.
- **Weekly open hour.** One fixed evening per spot when everyone shows up, which solves the empty-table problem.
- **Round-the-table mode (*Rundlauf*).** A whole group plays at one table with no ranking.
- **Host.** A volunteer regular who welcomes newcomers.
- **Away games.** Visiting another spot earns a bonus for both spots, so communities mix.
- **Regular of the spot.** A title for whoever showed up most in the last 90 days, so anyone can earn it.

### Scoring and fair play

- **Showing up scores.** Points for visits, new spots and new opponents; a win is only a small bonus.
- **Two-sided confirmation.** A result counts only when both players confirm it at the table, for example by scanning a code on the other phone.
- **Disputes cost nothing.** A rejected or unanswered result is recorded as "played, no result". Both keep their activity points and no rank moves.
- **No auto-confirm.** Otherwise people could enter fake wins against players who never check.
- **Friendly mode.** Unranked games need no confirmation.
- **Decider button.** A disputed game can be settled with a rematch.
- **Seasons.** Three to six weeks, then a reset so new teams can win.
- **Variety, not volume.** The leaderboard rewards playing many different people, so two friends can't farm it. See [Fair play](#fair-play-no-farming-the-leaderboard).

### AI

- **Weekly reporter.** A short recap in Bavarian tone, for example "Giesing takes the Theresienwiese table from Schwabing".
- **Spot of the week.** The recap highlights the liveliest spot, not the best player.

### For the city

- **Usage data.** Check-ins show which spots are used and which are not.
- **Repair flags.** Players can report a broken net or hoop.
- **Equipment through partners.** Nearby cafes and kiosks lend paddles and balls and appear on the map.

### Ease of use

- No install and no account needed to look at the map.
- Three screens only: the map, your home spot, the recap.
- Large buttons that work outdoors with one hand.
- Kid-friendly tone: hosts and regulars instead of bosses and kings.

## Fair play: no farming the leaderboard

**The problem.** Two friends could climb the leaderboard by playing only each other, game after game. We want to stop that without discouraging anyone from playing with friends, and without a skill rating (MMR).

**The answer in one line:** repeat opponents earn fewer points and new ones earn more. Points come from variety, not volume.

### Two currencies

| | Coins | Community points |
| --- | --- | --- |
| What they're for | Cosmetics only | The leaderboard |
| How you earn them | Every game, including the tenth one with your best friend | Variety: new opponents, new spots, welcoming newcomers |
| Why | Playing with friends never feels penalised | Farming one friend can't move the ranking |

### How community points work

- **Same opponent in one week:** the first game gives full points, the second half, and further games none. It resets every Monday.
- **New buddy:** the first game ever with someone gives the biggest bonus, to both players.
- **Welcoming a newcomer:** playing someone on their first visit gives a bonus to you, to them and to the spot.
- **The ranking counts breadth:** different opponents and different spots per season, not the number of games or wins. Two friends farming each other hit a ceiling almost immediately.

In the app it's a **"new buddy bonus"**, never a "repeat penalty". The maths is the same, but it reads as a reward.

### Closing the other loopholes

| Loophole | Rule |
| --- | --- |
| Fake second accounts | A new account only counts as a "new buddy" after it has checked in on two different days and played two other people. |
| Fake games | Both players must be checked in at the spot, and both confirm the result. |
| Grinding | A daily cap on community points per person. |

A group of four or five rotating among themselves will still score well. We allow that, because it is a community forming.

### Community rewards, nothing gatekept

- **Spot goals.** When a spot reaches its weekly goal, every regular gets the cosmetic, such as a spot badge, a map colour or a mascot outfit.
- **Roles for top contributors.** The most active regulars become hosts. They can set the open hour, pin a note on the spot wall, welcome newcomers and confirm repair reports. These are responsibilities, so nobody else loses a feature.
- **A real-world prize (proposal).** The winning district could get something for its spot, like a new net or a small tournament. That needs the city's agreement, so we pitch it as a proposal.

### Why this design

- **No system stops all cheating.** Keeping rewards cosmetic and shared makes cheating not worth the effort.
- **No skill rating needed.** Points depend on who you played and where, not on how good you are, so beginners count as much as experts ("showing up scores").
- **Rewards go to the community.** Spot goals and district standings fit the brief: the team is the scoreboard, the city is the season.

## Competition

The basic pieces already exist: table maps, court check-ins and individual rankings. Nothing found combines team scoring, home-spot communities, several sports and city data for Munich.

| Who | Where | What it does | How we differ or what we borrow |
| --- | --- | --- | --- |
| Pongmasters | Germany | Table map, skill-based matchfinder, rankings where the winner collects points, leagues, tournaments. Its site lists the German Table Tennis Federation as contact. | Table tennis only, individual skill ranking. We score showing up, for teams, across sports. Possible partner. |
| PingPongMap | Global | Map of public tables, running since 2006 | A map only, no game |
| Court check-in apps | Global | Check in at a basketball court so others can join | Check-in is standard; do not pitch it as new |
| Fit im Park | Munich | Free daily classes in 16 parks, May to September, no sign-up | Instructor-led classes; ours is self-organised play. Position beside it. |
| City sports map | Munich | A council document describes an interactive map of pitches and sports areas for muenchen.de and the city app | A plain map is not new; the game layer is |
| Stadtradeln | Munich | Three-week cycling challenge in teams | Borrow short seasons, open teams, award ceremony |
| Beat the Street | UK | Six-week town-wide game where teams tap points | Borrow the time-limited game and schools as teams |
| Ping! | England | Public tables with bats and balls hosted by a local table partner | Borrow equipment through partners |
| Strava Local Legends | Global | Title for most efforts in a rolling 90 days, not the fastest time | Borrow the rolling window that rewards showing up |
| Turf | Sweden | Capture zones by being there; everything resets each round | Borrow the reset so new groups can win |
| CopenPay | Copenhagen | Good deeds earn small rewards | Experience matters more than prizes |

**How to say it in the pitch:** "Apps like Pongmasters help keen players find matches; we get the whole neighbourhood out." Lead the demo with the coloured map and the weekly recap, not the scoring, because scoring is the part that looks most like existing apps.

**Pongmasters feedback to use:** the team reports about 64 store reviews, with complaints about the interface. Read the specific complaints and fix exactly those.

## Evidence

Other cities show that playful, team-based city games reach many people, and Munich already joins such challenges. Nobody has yet shown that Munich residents will check in at a table.

| What it supports | Figure | Source |
| --- | --- | --- |
| The need to meet people | 51% of young adults in Germany at least moderately lonely | Bertelsmann Stiftung |
| Munich joins team challenges | 22,186 active riders in 937 teams over three weeks in 2026 | Stadtradeln Munich |
| Locals show up for free, fixed-time sport | 16 parks, daily, in its 30th season | Fit im Park |
| City games reach whole towns | 12,364 players, 14% of one town's population | Beat the Street Burnley |
| They change behaviour | Walking up 180 minutes per week, self-reported | Pilot evaluation |
| Public tables draw non-players | 1.24 million participants in a year across 25 areas | Table Tennis England |
| They reach beyond the usual crowd | 40% female participants | Ping! guide |
| Prizes are not the main draw | 48% motivated by the experience, 23% by rewards | CopenPay release |
| Equipment boxes will not work | The city rejected app-unlocked boxes over vandalism, theft and cost | City reply |

The Stadtradeln turnout is about 1.4% of Munich residents by our own calculation. That is a realistic first-year ceiling. No reliable market-size figure for pickup-sport apps was found, so none should be quoted.

## Added value

### For residents

- A free, easy reason to go outside and meet neighbours through play, with no small talk needed.
- Beginners count as much as experts, because showing up scores.
- A place to belong: a home spot with familiar faces.

### For the city

- More use of courts it has already paid for and keeps renovating.
- Data on which spots are popular and which need repair.
- A weekly stream of small, local good news, which is what the challenge asks for.
- It builds on open data the city already publishes.

## Weekend MVP

The challenge asks for a responsive MVP that works, so the build is a web page with three screens.

### Build

- [ ] Map of spots from the city's playground data, filtered to table tennis and streetball
- [ ] Check-in page opened from a code, with "who is here now"
- [ ] Home spot page: regulars, weekly open hour, wall
- [ ] Result entry with two-sided confirmation
- [ ] Team and district totals, coloured map
- [ ] AI weekly recap generated from the week's check-ins

### Roadmap (mention only)

- Seasons with reset and award
- Away-game bonus and "regular of the spot" title
- Equipment partners on the map
- Repair flags sent to the city

### Demo

1. Scan a code on a table on stage and check in.
2. Show the map changing colour.
3. Read out the AI recap.
4. Close with the pitch line.

## Risks and open questions

### Risks

- **Empty start.** A map with nobody on it is discouraging. The weekly open hour and a launch season concentrate people in time.
- **Winter.** Outdoor play drops in the cold months. Launch in spring, or highlight lit and covered spots.
- **"It already exists."** The judges check for this. Name Pongmasters yourselves and lead with teams, home spots and city data.
- **Children's data.** Kids will use it, so keep accounts minimal and show no precise live location of individuals.
- **Codes on tables.** Stickers need the city's permission and upkeep.
- **Unverified demand.** The cheapest test is one code on one busy table for a weekend, counting scans.

### Open questions

- Does the playground dataset cover all tables and hoops, or do spots need adding by hand?
- Would the city's sport department run the weekly open hour together with Fit im Park?
- Would the table tennis federation behind Pongmasters partner or object?

## Development

### What's built so far

- Map of every public court in Munich from OpenStreetMap. Zoomed out, nearby courts group into count bubbles; busy courts glow and grow with the number of people there
- Every spot is a community: join it and get a notification when someone checks in there
- Check-in needs your location (within 150 m of the court); only those check-ins score
- Leaderboard per spot, "Regulars this month": days you showed up (once per day) plus matches played; #1 is the regular of the spot
- Votes on who can play (public / sometimes / private) and opening hours, starting from OSM data
- Create and join matches; Matches tab and You tab
- Court photos (feature flag `courtPhotos`): photos linked in OpenStreetMap (with author and licence) plus photos members upload
- Own backend on a laptop (`server/`: Node + SQLite): anonymous accounts, shared data with live updates over a WebSocket, server-side check-in verification (positions are never stored), push notifications to members. Without it the app runs in demo mode with made-up activity

### Getting started

Requirements: Node 22+, and the **Expo Go** app on your phone (iOS / Android).

```bash
cd mobile
npm install
npx expo start        # scan the QR code with Expo Go (phone on the same network as the laptop)
```

This runs in **demo mode**. To share data between phones, start the backend on one laptop and point the app at it:

```bash
cd server && npm install && npm start     # prints EXPO_PUBLIC_API_URL=http://<laptop IP>:8787
# put that line into mobile/.env.local (template: mobile/.env.example), then:
cd mobile && npx expo start -c
```

Details: [server/README.md](server/README.md).

**Feature flags:** You tab → *Developer settings* switches features on and off on that phone (saved on the device). Add new flags in `mobile/src/features/flags/flags.ts` and read them with `useFlag('name')`.

If the phone can't connect (eduroam blocks device-to-device traffic), use `npx expo start --tunnel`.
`npm run web` works too, but the map is phone-only; web shows a list instead.

### How the app is built

```
mobile/src/
  app/                       Screens (Expo Router, file = route)
    (tabs)/index.tsx         Map with every court + sport filter
    (tabs)/matches/          All upcoming matches
    (tabs)/profile/          Your check-in and matches
    court/[id].tsx           Court community sheet: who's here, check in, matches
    new-match.tsx            Create-a-match form (modal)
  features/
    courts/osm.ts            Overpass query, OSM + city points → Court (groups nearby pitches), credits
    courts/use-courts.ts     Live OSM data merged with the city points, falls back to the bundled snapshot
    community/store.ts       Community state + actions; syncs with the backend or runs in demo mode
    community/backend.ts     Backend reads/writes/realtime
    community/leaderboard.ts Per-court scoring
    notifications/           Local + push notifications
    location/                User location
  components/                Map, match card, buttons/chips
  theme/tokens.ts            Colours, spacing, type
  data/courts-snapshot.json  Offline copy of Munich courts (`npm run fetch-courts`)
  data/city-courts.json      Table-tennis playgrounds from the city's list (`npm run fetch-courts`)
  lib/api.ts                 Backend client (EXPO_PUBLIC_API_URL)
server/                      Backend: Node + SQLite + WebSocket; see server/README.md
```

**Open work:**
- Accounts are anonymous (one per install). Linking an email so you keep your history on a new phone is not built yet.
- Real push needs an EAS project id (see server/README.md). In-app notifications work without it.

### Court data

Two open sources, merged by `buildCourts` in `features/courts/osm.ts`. The app and `npm run fetch-courts` use the same function, so court ids match.

| Source | What it gives | Licence and credit |
| --- | --- | --- |
| [OpenStreetMap](https://www.openstreetmap.org) via Overpass | Pitches for all 8 sports. Table tennis is also read from `sport=table_tennis` without `leisure=pitch`, from `playground=table_tennis`, and from playgrounds tagged or described as having table tennis. `capacity` = number of tables. An outline drawn around tables that are mapped one by one is not counted again | © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright) |
| [Öffentliche Spielplätze München](https://opendata.muenchen.de/dataset/oeffentliche-spielplaetze-muenchen) (Landeshauptstadt München, Baureferat) | Playgrounds with table tennis. No table count (shown as "number unknown"); the point is the playground's address, not the table. Last updated by the city 2024-08-29 | [dl-de/by-2-0](https://www.govdata.de/dl-de/by-2-0). We filter it to table tennis and merge it with OSM, which the licence requires us to say |

A city playground within 100 m of an OSM table is treated as the same place and dropped (the city's point is the playground's address; matches fade out at about 80 m).

Credits are in `SOURCE_CREDITS` / `MAP_CREDIT` (`features/courts/osm.ts`); keep them visible wherever court data is shown. The bundled `mobile/src/data/*.json` files are a database derived from OpenStreetMap and are available under the ODbL; `scripts/fetch-courts.mjs` builds them.

Coverage on 2026-11-28 inside `MUNICH_BBOX` (a rectangle around the city, so it takes in the edges of Unterföhring, Unterhaching, Gräfelfing and other neighbouring towns), compared with the crowd-sourced pingpongmap.net (1,044 tables at 648 spots in that rectangle):

| | Table-tennis pins | pingpongmap spots with one of our pins within 100 m |
| --- | --- | --- |
| Before (OSM `leisure=pitch` only) | 441 (632 OSM objects, each shown as one table) | 51.2% |
| Now (all OSM tags + city playgrounds) | 517: 682 counted tables at 462 spots, plus 55 playgrounds with table tennis but no count (53 only in the city list) | 57.7% |

Most of the rest is in no open source we may use. A few are in OSM but tagged `access=private`, which the app hides on purpose. pingpongmap.net publishes no licence, so using its data needs the operator's permission. Google, Apple, HERE, TomTom, Foursquare and Mapbox have no table-tennis category, and their terms forbid storing results.

**Keeping it fresh:**
- Live loading: the app asks Overpass on start. It uses `overpass-api.de`, which asks for under ~100 queries a day across all users. The full query took 17–46 s on 2026-11-28, so the bundled snapshot is shown meanwhile. An answer that timed out (`remark`) or holds no pitches is ignored.
- Bundled snapshot: run `npm run fetch-courts` before a demo or release. Public Overpass servers are often busy (504/429); run it again after a minute.
- For real use: overpass-api.de asks regular users for under about 100 queries a day, counting all of an app's users together. One answer is about 0.6 MB, or about 80 KB gzipped. So build the snapshot once a day in CI and serve it as a static file instead of every phone querying Overpass.

### Team workflow

4 people work on this at once, so **never commit to `master`**:

```bash
git switch master && git pull           # always start from the latest master
git switch -c feat/<short-name>         # one branch per feature
# ...commit work...
git fetch origin && git rebase origin/master   # rebase (no merge commits) before pushing
git push -u origin feat/<short-name>    # after a rebase: git push --force-with-lease
gh pr create                            # open a PR, someone else reviews + merges
```

Before pushing: `cd mobile && npm run typecheck && npm run lint`.

Add packages with `npx expo install <pkg>`, not `npm install`, so versions match the Expo SDK.

### Claude Code setup

The repo enables these plugins for everyone (`.claude/settings.json`); Claude Code asks you to install them when you open the repo:
`expo`, `frontend-design`, `typescript-lsp`, `superpowers`, `feature-dev`, `pr-review-toolkit`.

`typescript-lsp` needs the language server installed: `npm i -g typescript-language-server typescript`.
