<!-- GENERATED from skills/deploy-vercel/SKILL.md. Edit that file, then run npm run sync-skills. -->
---
name: deploy-vercel
description: Create a new Vercel project, configure env vars and Neon, migrate, deploy, and verify login, invites, and chat — never overwrite someone else's production portfolio.
---

# Deploy Folio to Vercel

## Safety

- **Create a new Vercel project** for this owner every time.
- **Never** change env vars, domains, or Git links on another designer’s live portfolio (e.g. a named production project for a different person).
- Import `https://github.com/kducharme/folio-template` (`main`), or the owner's fork. Do not import the private production portfolio repo.

## Steps

1. Human: approve new Vercel project name.
2. Import `https://github.com/kducharme/folio-template` (branch `main`, or the owner's fork).
3. Add **Neon** integration → confirms `DATABASE_URL`.
4. Set production environment variables (`AGENTS.md` table):
   - `SESSION_SECRET` (new random)
   - `PORTFOLIO_PASSWORD`, `ADMIN_PASSWORD` (hashed via `npm run hash-password`)
   - `ANTHROPIC_API_KEY`
   - `SITE_URL` = `https://<their-vercel-domain>`
   - `CRON_SECRET` (random bearer for cron route)
   - Optional: `REPORT_API_TOKEN`, `DEMO_INVITE_PASSWORD`, `OPEN_DEMO`
5. Deploy and watch build logs for `[migrate] Database is up to date.`
6. Post-deploy verification:
   - `/login` with portfolio password
   - `/admin` with admin password
   - Create invite → open `/i/<slug>` (link must use `SITE_URL`)
   - Send a chat message (confirms API key)
   - Optional: `npm run verify -- --production` against pulled env locally

## Preview environments

Preview may skip DB migrations when sharing production Neon — see `scripts/migrate.mts`. Do not test destructive DB ops on production.

## Rollback

Use Vercel deployment history to promote a previous deployment; run migrations forward only when schema changes require it.