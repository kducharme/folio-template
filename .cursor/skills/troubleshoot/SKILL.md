<!-- GENERATED from skills/troubleshoot/SKILL.md. Edit that file, then run npm run sync-skills. -->
---
name: troubleshoot
description: Diagnose common Folio local and Vercel errors — database, env vars, auth, migrations, PGlite locks, and agent API failures.
---

# Troubleshoot Folio

Run `npm run verify` and `npm run verify -- --production` (for deploy-shaped config) first.

## Environment

| Symptom | Fix |
|---------|-----|
| Sessions invalid / random logouts | Set stable `SESSION_SECRET`; same value across all instances |
| `/admin` or `/login` always fails in prod | Set hashed `ADMIN_PASSWORD` / `PORTFOLIO_PASSWORD`; plain text only works in local dev defaults |
| Invite links point at wrong domain | Set `SITE_URL` to deployment origin; redeploy |
| `/api/agent/*` 401 | Set `REPORT_API_TOKEN`; send `Authorization: Bearer …` |
| Cron 401 | Set `CRON_SECRET`; Vercel cron sends bearer |

## Database

| Symptom | Fix |
|---------|-----|
| Local “cannot connect” / PGlite errors | Stop duplicate processes using `.data/pglite/`; one `next dev` at a time |
| `seed:demo` / script fails locally | Dev server holds PGlite — stop dev server or use Neon `DATABASE_URL` for scripts |
| Prod schema mismatch | `npm run db:migrate` with production `DATABASE_URL`; check build log for `[migrate]` |
| Preview wrong schema | See `PREVIEW_DATABASE_ISOLATED` in `scripts/migrate.mts` |

## Agent / chat

| Symptom | Fix |
|---------|-----|
| Chat errors in production | `ANTHROPIC_API_KEY`, billing, model `AGENT_MODEL` |
| Empty or generic answers | Check `content/knowledge/` and project files; remove blocking `TODO:` |
| Rate limits | Adjust `CHAT_LIMIT_*` env vars in `.env.example` |

## Build / Next.js

| Symptom | Fix |
|---------|-----|
| Unfamiliar Next API | Read `node_modules/next/dist/docs/` (Next 16) per `AGENTS.md` |
| Type errors after edit | `npm run typecheck` |

## Access flow

| Symptom | Fix |
|---------|-----|
| Bare domain shows request access, not home | Expected without session — use `/login` or `/i/<slug>` |
| Personal link 404 | Slug revoked/expired; check `/admin` or `GET /api/agent/invites` |

## Escalation

Capture: command run, env mode (local/preview/prod), redacted env key **names** only, relevant log lines. Point owner to `AGENTS.md` pitfalls section.