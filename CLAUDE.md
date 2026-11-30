# CLAUDE.md

Munich sports-courts community app (HackaTUM 2026). Expo app lives in `mobile/`, the backend (Node + SQLite) in `server/`; read `mobile/AGENTS.md` before touching Expo code. Structure and open TODOs are in `README.md`.

## Git: 4 people commit in parallel

- Never commit or push to `master`. Never merge PRs.
- Always `git fetch origin` first. Start new work on a fresh branch from the latest `origin/master` (`feat/…`, `fix/…`, `chore/…`).
- Rebase onto `origin/master` before pushing (no merge commits); push rebased branches with `--force-with-lease`, never `--force`.
- Open a PR with `gh pr create`.

## Before saying something is done

`cd mobile && npm run typecheck && npm run lint`

## Conventions

- Screens only in `mobile/src/app/`; logic in `mobile/src/features/<area>/`; shared UI in `mobile/src/components/`.
- Colours/spacing from `mobile/src/theme/tokens.ts`. The `live` teal (`live`, `liveSoft`, `onLive`, `onLiveSoft`) means "people are here now"; don't use those tokens for anything else. Decorative teal uses `mint` / `teal`.
- `mobile/src/features/courts/osm.ts` must not have runtime imports (the snapshot script imports it with Node).
- The server shares that court-data pipeline: `server/src/courts-cache.ts` (GET /courts) imports `osm.ts` and reads `mobile/src/data/*.json`. The Docker image ships them, so keep those paths working.
- Show the court-data credits wherever court data appears: `SOURCE_CREDITS` / `MAP_CREDIT` in `mobile/src/features/courts/osm.ts` (OpenStreetMap, ODbL; City of Munich playgrounds, dl-de/by-2-0).

## Backend (`server/`: Node + SQLite)

- Run `cd server && npm test && npm run typecheck` after changing it.
- Every write route checks that you only change your own rows; trusted values (like a verified check-in) are computed on the server.
- Never store user positions. The schema is created with `create table if not exists`; for changes to existing tables, add an explicit migration step in `src/db.ts`.
- `mobile/src/features/community/store.ts` must keep working without `EXPO_PUBLIC_API_URL` (demo mode).
