<!-- GENERATED from skills/deploy-vercel/SKILL.md. Edit that file, then run npm run sync-skills. -->
---
name: deploy-vercel
description: Create a new Vercel project, configure env vars and Neon, migrate, deploy, and verify login, invites, and chat — never overwrite someone else's production portfolio.
---

# Deploy Folio to Vercel

## Safety

- **Create a new Vercel project** for this owner every time.
- **Never** change env vars, domains, or Git links on another designer’s live portfolio (e.g. a named production project for a different person).
- Prefer the Deploy button in `README.md`. It attaches Neon and asks for no environment variables.
- If you import by hand, import **the owner's fork**. Import `https://github.com/kducharme/folio-template` only when they do not have a fork yet. Never import someone else's private portfolio.

## Steps

1. New Vercel project. Accept the Neon database when it is offered. Do not paste `ANTHROPIC_API_KEY`, passwords, or `SESSION_SECRET` unless they asked for those overrides.
2. Deploy. The build migrates the database.
3. Open the site. They choose a password on `/setup` before anyone else does.
4. Tell them to add a card under Vercel → AI Gateway so the free monthly credit can start. Do not buy credits.
5. Check `/login`, `/admin`, one invite from `/admin/invites/new`, and one chat message. Invite links use the Vercel domain when `SITE_URL` is unset. If chat says a card is needed, that is the AI Gateway step above, not a missing API key.

## Preview environments

Preview may skip DB migrations when sharing production Neon — see `scripts/migrate.mts`. Do not test destructive DB ops on production.

## Rollback

Use Vercel deployment history to promote a previous deployment; run migrations forward only when schema changes require it.