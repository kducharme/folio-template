<!-- GENERATED from skills/setup-local/SKILL.md. Edit that file, then run npm run sync-skills. -->
---
name: setup-local
description: Install dependencies, configure .env.local, run database migrations, start the dev server, and verify Folio runs locally.
---

# Setup local Folio

Read `AGENTS.md` first. Use **only** npm scripts and documented defaults unless the human asks otherwise.

Clone from `https://github.com/kducharme/folio-template` if the tree is not already local.

## Steps

1. `npm install`
2. `npm run setup` — copies `.env.example` → `.env.local` if missing; generates `SESSION_SECRET` only when empty; runs `db:migrate` when `DATABASE_URL` is set. **Never** overwrite existing `.env.local` secrets.
3. Ask the human for `ANTHROPIC_API_KEY` if they want production-like agent behavior locally.
4. For local invite links, set `SITE_URL=http://localhost:3100` in `.env.local`.
5. Optional: `DEMO_INVITE_PASSWORD` then `npm run seed:demo` (may fail if dev server holds PGlite — use admin UI instead).
6. `npm run build` once (catches content/YAML issues; generates Next route types), or go straight to `npm run dev -- -p 3100`.
7. Sign in at `/login`. In development, with passwords unset, visitor password is `portfolio` and admin is `admin`. Leave `OPEN_DEMO` unset unless the owner wants a public passwordless demo and has an Anthropic spending cap.
8. `npm run verify` (add `--no-http` if the server is not up yet).

## Local defaults (development, passwords unset)

- Visitor login: `portfolio`
- Admin login: `/admin/login` → `admin`
- Database: PGlite in `.data/` when `DATABASE_URL` is unset

## Done when

- `/login` loads
- Admin dashboard reachable after admin sign-in
- `npm run verify` passes with no errors