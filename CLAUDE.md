# CLAUDE.md

Munich sports-courts community app (HackaTUM 2026). Expo app lives in `mobile/`; read `mobile/AGENTS.md` before touching Expo code. Structure and open TODOs are in `README.md`.

## Git: 4 people commit in parallel

- Never commit or push to `master`. Never merge PRs.
- Always `git fetch origin` first. Start new work on a fresh branch from the latest `origin/master` (`feat/…`, `fix/…`, `chore/…`).
- Rebase onto `origin/master` before pushing (no merge commits); push rebased branches with `--force-with-lease`, never `--force`.
- Open a PR with `gh pr create`.

## Before saying something is done

`cd mobile && npm run typecheck && npm run lint`

## Conventions

- Screens only in `mobile/src/app/`; logic in `mobile/src/features/<area>/`; shared UI in `mobile/src/components/`.
- Colours/spacing from `mobile/src/theme/tokens.ts`. The `live` gold means "people are here now"; don't use it for anything else.
- `mobile/src/features/courts/osm.ts` must not have runtime imports (the snapshot script imports it with Node).
- Show "© OpenStreetMap contributors" wherever court data appears.

## Backend (Supabase)

- Schema and rules live in `supabase/migrations/`. Never edit an applied migration; add a new one.
- Every table has row-level security. New tables need RLS policies; writes that must be trusted (like verified check-ins) go through `security definer` functions.
- Never store user positions. Never put the `service_role` key in the app or git.
- `mobile/src/features/community/store.ts` must keep working without Supabase keys (demo mode).
