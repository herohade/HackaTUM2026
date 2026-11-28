# Come Play: who builds which screen

The 12 first screens are done on `feat/come-play`. These are the rest of the design canvas
(https://claude.ai/artifact/Echo9HdjuAaGTKELc8z2Zv), split so that nobody edits the same file.
A copy of every mockup is in `design/screens/*.dc.html`, described screen by screen in `design/INVENTORY.md`
(so coding agents can read the design without access to the canvas).

## How we work

1. Start from the latest `feat/come-play`: `git fetch && git switch -c feat/screens-<group> origin/feat/come-play`.
2. Edit **only the files and folders your group owns** (table below). New files go in your group's folders.
3. Need a change in a shared file? Don't make it. Post it in the team chat; the shared-file owner (Selim) adds it.
4. Open a PR into `feat/come-play` (not `master`). Rebase on `origin/feat/come-play` first.
5. Before pushing: `cd mobile && npm run typecheck && npm run lint`, and open your screens on a phone.

## Groups

| Group | Screens (canvas number, file) | Owner | Owns |
| --- | --- | --- | --- |
| A Sign-in and onboarding | 22 Log in (`Login`), 23 Sign up (`SignUp`), 24 Reset password (`ResetPassword`), 25 Onboarding with Kindl (`OnboardingKindl`), 13 Pick your home spot (`Onboarding`), 1 Welcome change ("Continue with email" opens Log in) | Selim | `app/login.tsx`, `app/signup.tsx`, `app/reset-password.tsx`, `app/onboarding/`, `app/welcome.tsx`, `app/setup.tsx`, `components/kindl/`, `components/auth/`, `features/auth/` |
| C Coins, shop and ranks | 16 Coins and community points (`Wallet`), 17 Shop (`Shop`), 18 Ranks local and beyond (`RanksScope`), 15 Result with a regular buddy (`ResultRepeat`) | Selim | `app/wallet.tsx`, `app/shop.tsx`, `app/(tabs)/ranks.tsx`, `app/result/`, `components/wallet/`, `components/shop/`, `components/ranks-profile/rank-*`, `components/ranks-profile/podium.tsx`, `features/coins/`, `features/points/` |
| B Me tab and profile | 7 Me (`Profile`), 27 Change my info (`EditProfile`), 2/3/6 the new 4th tab "Me", 26 Buddy found with Kindl (`MatchKindl`) | Teammate 1 | `app/(tabs)/_layout.tsx`, `app/(tabs)/me.tsx`, `app/profile/`, `app/edit-profile.tsx`, `app/request/`, `components/tab-bar.tsx`, `components/me/`, the other `components/ranks-profile/*` files, `components/match-result-dispute/request-panels.tsx`, `features/profile/` |
| D Home spot community | 14 Home spot community (`Spot`), 19 Weekly recap (`Recap`), 20 Host tools (`HostTools`), 21 Community goal reached (`GoalReached`) | Teammate 2 | `app/court/`, `app/recap.tsx`, `app/host-tools/`, `app/goal/`, `components/spot/`, `components/court-photos.tsx`, `components/leaderboard.tsx`, `components/new-match-form.tsx`, `components/match-row.tsx`, `features/spot/` |
| M Map pins | Map pins, clusters and live pins in the design's white style (Map.dc.html) | Teammate 3 | `components/court-map.tsx`, `components/map-images.ts`, `components/map-dots.ts`, `scripts/make-map-dots.mjs`, `assets/map/` |

All paths are under `mobile/src/` except `scripts/` and `assets/` (under `mobile/`).

## Shared files: owner Selim, ask before changing

`theme/tokens.ts`, `components/ui.tsx`, the design components in `components/` (button, card, chip, pill,
icon, avatar, screen, screen-header, sheet-card, banner, coin-badge, progress-*), `features/community/store.ts`,
`features/community/backend.ts`, `features/courts/*`, `app/_layout.tsx`, `package.json` / `package-lock.json`,
`server/`, `README.md`, `CLAUDE.md`.

- **Routes:** Expo Router picks up a new file by itself. Set a screen's options inside the screen
  (`<Stack.Screen options={…} />`), not in `app/_layout.tsx`, so nobody has to edit the root layout.
- **New packages:** none without asking; a second person changing `package-lock.json` is a guaranteed conflict.

## Things other groups wait for (Selim delivers these first)

- `components/kindl/kindl.tsx`: the Kindl mascot (`<Kindl pose="wave" | "cheer" | "think" size={…} />`). Groups A and B use it.
- `features/points/`: community points (the fair-play rules in README, "Fair play"): `communityPoints(game, history)`,
  `newBuddyBonus`, weekly repeat-opponent rule, daily cap. Groups B and C use it; until it lands, show coins only.

## Design decisions already made

- Coin balance everywhere = the real balance (the canvas shows 602 on Home and 637 elsewhere).
- The Ranks tab always opens "Ranks: local and beyond" (`RanksScope`); the old Leaderboard goes.
- Scoring follows the fair-play rules: coins for every game, community points for variety, no win bonus.
  The older Result and Match screens' "+10 / win bonus" copy is out of date.
- Onboarding has 2 steps, not 3, and "Continue with Google" also goes through onboarding.
- Kindl's colour: the in-app navy `#1B1340`.
- Screens nothing links to: "Community goal reached" opens when a spot reaches its weekly goal; Host tools from
  the home spot page for hosts; the Weekly recap from its notification.
