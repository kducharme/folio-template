# Folio — agent guide

**Start here.** If the person wants their own portfolio, they can say **“set up my folio.”** Follow `skills/folio-setup/SKILL.md` with them. Do not skip ahead, do not print secrets, and resume from `.folio/setup-state.json` when it exists.

Folio is a Next.js portfolio where a designer’s work, story, and knowledge base power an AI chat agent. Visitors sign in with a shared password or a personal invite link (`/i/<slug>`), explore case studies from Markdown, and talk in one continuous chat guided by a plan. The link to share is `/i/<slug>#k=<password>`: the fragment fills the password on the welcome page, the visitor taps Sign in, and the browser never sends the fragment. The page without the key still works if they type the password. Owners use `/admin` as a job tracker and invite console; automation uses the machine API at `/api/agent/*`. The **starter template** ships with placeholder designer **Alex Rivera** — replace `content/` and env-driven settings with the real owner’s details.

## Skills

Canonical copies are in `skills/`. `.cursor/skills/` and `.claude/skills/` are generated. Edit `skills/`, then run `npm run sync-skills`.

| Skill | When |
| --- | --- |
| `folio-setup` | First-time setup, from zero to a live site, with the person in the loop |
| `personalize` | Rewrite `content/` from their resume, links, or notes. No invented metrics |
| `update-experience` | Bio, links, and jobs from pasted text or a resume |
| `add-case-study` | Add one project page with valid frontmatter |
| `deploy-vercel` | New Vercel project, Neon, env vars. Never someone else's project |
| `research-company` | Public research for one company and role, cited, saved under `research/` |
| `create-tailored-invite` | `POST /api/agent/invites` with that research package. Password shown once |
| `create-invite` | A plain invite when there is nothing to research. Points at the two skills above |
| `track-applications` | Read the job list and activity report. Follow-ups go in the research notes |
| `setup-local` | Install, env file, dev server |
| `troubleshoot` | Local and Vercel failures |

`GROK.md` is the short page for an agent that only has a pasted prompt. `CLAUDE.md` points Claude Code here.

This repo targets **Next.js 16**. APIs and conventions may differ from older Next versions. Before using unfamiliar framework APIs, read the guides under `node_modules/next/dist/docs/` (from this directory). Heed deprecation notices there.

---

## Architecture

| Area | Location | Role |
|------|----------|------|
| App routes | `src/app/` | App Router pages and route handlers |
| Visitor shell | `src/app/(app)/` | Home, work, projects, about, agent lab |
| Sign-in | `src/app/login/`, `src/app/i/[slug]/`, `src/app/request-access/` | Password, invites, access requests |
| Admin | `src/app/admin/` | Jobs, invites, demo account, learnings |
| Machine API | `src/app/api/agent/` | Bearer-auth JSON API (`lib/machine-api.ts`) |
| Cron | `src/app/api/cron/` | Scheduled jobs (`CRON_SECRET`) |
| Agent | `src/lib/agent/` | Model, tools, prompts, plan, grounding |
| Content loading | `src/lib/content.ts`, `src/lib/case-study-data.ts` | Markdown + frontmatter |
| Database | `src/lib/db/` | Drizzle schema; Neon or embedded PGlite |
| Invites | `src/lib/invites.ts`, `src/lib/demo.ts` | Personal links, demo account |
| Middleware gate | `src/proxy.ts` | Session cookies; public login and API exceptions |

**Data flow:** `content/` is read into the agent each turn. Visitor actions and the conversation persist in Postgres (Neon in production, PGlite in `.data/` when `DATABASE_URL` is unset locally).

---

## Content layout

All public copy and agent knowledge lives under `content/`:

| Path | Purpose |
|------|---------|
| `content/about.md` | Name, title, location, contact |
| `content/companies/*.md` | Employers: rail row, dates, summary |
| `content/projects/*.md` | Case studies: frontmatter + `## Overview / Problem / Approach / Decisions / Outcomes` |
| `content/media/<project-slug>/*` | Images (often WebP); referenced in project `visuals`; served via `/api/media` (not `public/`) |
| `content/knowledge/*.md` | Agent knowledge base (background, FAQ, how I work, etc.) |
| `content/skills/*.md` | Agent skill docs consumed by tooling |

Lines starting with `TODO:` are hidden on pages and omitted from agent reads. Use only metrics the owner will defend.

---

## Environment variables

Full list and comments: **`.env.example`**. Critical variables:

| Variable | When required | Purpose |
|----------|---------------|---------|
| `DATABASE_URL` | Production (Neon) | Postgres; Vercel Neon integration sets this (also `POSTGRES_URL`) |
| `SESSION_SECRET` | Production; recommended locally | Signs session cookies (`openssl rand -base64 32` or `npm run setup`) |
| `PORTFOLIO_PASSWORD` | Production | Visitor password (hash: `npm run hash-password -- '…'`); local default `portfolio` if unset in dev |
| `ADMIN_PASSWORD` | Production | `/admin` password (same hashing); local default `admin` if unset in dev |
| `ANTHROPIC_API_KEY` | Optional | Claude. Wins over the other keys. |
| `OPENAI_API_KEY` | Optional | OpenAI. Used when no Anthropic key is set. |
| `GEMINI_API_KEY` | Optional | Google AI Studio. No card. Free tier may use prompts to improve Google's products. |
| `AI_GATEWAY_API_KEY` | Off Vercel | AI Gateway with a key. On Vercel, OIDC is used when this is empty. |
| `MODEL` | Optional | One model id for the active provider. `AGENT_MODEL` is the fallback. |
| `SITE_URL` | Production + invite links | Absolute origin for `/i/<slug>` links (e.g. `https://you.vercel.app`) |
| `OPEN_DEMO` | Optional, off by default | `true` → passwordless `/demo`. Each visit is its own visitor. Set an Anthropic spending cap first. |
| `DEMO_INVITE_PASSWORD` | Optional | Password for the persistent demo invite; synced on use |
| `REPORT_API_TOKEN` | Machine API | Bearer token for `/api/agent/*`; unset → 401 |
| `CRON_SECRET` | Production cron | Bearer for `/api/cron/learnings` (see `vercel.json`) |

Also see chat limits, `OWNER_INVITE_IDS`, `ACCESS_REQUEST_WEBHOOK_URL`, `EVAL_SECRET` in `.env.example`. Key order and the AI options table are in `README.md`.

---

## Database and migrations

- **Local (no `DATABASE_URL`):** Embedded **PGlite** in `.data/pglite/`, migrated on first DB connect (`src/lib/db/index.ts`).
- **Production / remote:** **Neon** via `DATABASE_URL`. SQL migrations live in `drizzle/`.
- **Apply migrations:** `npm run db:migrate` or `tsx scripts/migrate.mts` (also runs before `next build`). Preview builds on Vercel may skip migrate when sharing production DB — see comments in `scripts/migrate.mts`.
- **Generate migrations after schema changes:** `npm run db:generate`.

---

## Local development

```bash
npm install
npm run setup          # .env.local, SESSION_SECRET, migrate (Neon only)
npm run dev -- -p 3100
```

| Command | Purpose |
|---------|---------|
| `npm run setup` | First-time env + migrate |
| `npm run verify` | Env validation; optional HTTP check on `/login` |
| `npm run seed:demo` | Demo invite when `DEMO_INVITE_PASSWORD` is set |
| `npm run db:migrate` | Run Drizzle migrations |
| `npm run hash-password` | Hash for `PORTFOLIO_PASSWORD` / `ADMIN_PASSWORD` |
| `npm run sync-skills` | Copy `skills/` into `.cursor/skills` and `.claude/skills` |
| `npm run typecheck` / `npm run lint` / `npm test` | Quality gates |

Default local sign-in: visitor `portfolio`, admin `admin` (when env passwords unset in development).

---

## Deploy (Vercel + Neon)

1. Create a **new** Vercel project for this owner — **never** repoint or overwrite another person’s production portfolio.
2. Connect [https://github.com/kducharme/folio-template](https://github.com/kducharme/folio-template) (`main`), or the owner's fork of that repo.
3. Add the **Neon** integration (sets `DATABASE_URL`).
4. Set production env vars from the table above (`SESSION_SECRET`, hashed passwords, `SITE_URL`, `CRON_SECRET`, `REPORT_API_TOKEN` as needed). Chat on Vercel uses AI Gateway with no API key. Set `ANTHROPIC_API_KEY` only when the owner wants that paid upgrade.
5. Deploy; build runs `scripts/migrate.mts` then `next build`.
6. Verify: `/login`, a test `/i/<slug>` invite, chat, and `/admin`.

Use skill **deploy-vercel** for step-by-step agent behavior.

---

## Common pitfalls

- **PGlite lock:** Only one process should own `.data/pglite/` (the dev server). CLI scripts that open PGlite may fail while `next dev` is running — use Neon `DATABASE_URL` for scripts or stop the dev server.
- **Invite URLs:** Set `SITE_URL` before sharing links; otherwise links fall back to `http://localhost:3000`.
- **Hashed passwords:** Production must use `scrypt:` hashes from `npm run hash-password`, not plain text in Vercel env.
- **Media paths:** Case study images belong in `content/media/`, referenced in frontmatter `visuals`, not in `public/`.
- **Machine API:** Requires `REPORT_API_TOKEN`; no CORS — intended for server-side assistants only. Unset means 401.
- **Fail closed:** `portfolio` / `admin` and the dev session-signing key apply only when `NODE_ENV=development`. Production with `SESSION_SECRET`, `CRON_SECRET`, or `REPORT_API_TOKEN` unset denies those doors.
- **OPEN_DEMO:** Off unless set. It does not grant admin, other invites, or the machine API. It does let strangers chat and spend the chat provider (AI Gateway credit, or a key if one is set) up to `CHAT_LIMIT_*` (see README Security). Tell the owner to set a provider spending cap.
- **Webhooks:** `ACCESS_REQUEST_WEBHOOK_URL` must be public https. The app will not call private or metadata hosts.
- **Preview vs production DB:** Migrations skipped on preview when not isolated — do not assume preview has its own schema until `PREVIEW_DATABASE_ISOLATED=true`.

---

## Skills (Cursor / Claude)

Procedures live in mirrored skills:

- `.cursor/skills/<name>/SKILL.md`
- `.claude/skills/<name>/SKILL.md`

Names: `folio-setup`, `personalize`, `update-experience`, `add-case-study`, `deploy-vercel`, `research-company`, `create-tailored-invite`, `create-invite`, `track-applications`, `setup-local`, `troubleshoot`.

---

## First-run checklist (agents)

Follow in order. **Ask the human only** for secrets you cannot invent (API keys, chosen passwords, production domain decisions).

1. **If a person is present,** follow `skills/folio-setup/SKILL.md` instead of improvising. Otherwise clone `https://github.com/kducharme/folio-template` and **read** this file and `.env.example`.
2. **Run** `npm install` and `npm run setup`. Setup writes `.env.local` and generates `SESSION_SECRET`, `CRON_SECRET`, `EVAL_SECRET`, and `REPORT_API_TOKEN` when empty. It does not print those values.
3. **Do not ask** for an Anthropic key. On Vercel, chat uses AI Gateway with no key. Locally, with no key, chat is a scripted stand-in. Ask for a key only if they want Claude.
4. **Do not ask** for passwords on a Vercel deploy. The first visit to the site is `/setup`, where they choose one password. Locally, unset passwords are visitor `portfolio` and admin `admin`.
5. **Leave** `SITE_URL` unset unless they have a custom domain. Invite links use the Vercel domain, or `http://localhost:3100` locally.
6. **Content** is `content/`. Read `content/README.md`. Use `update-experience` and `add-case-study`. Do not invent metrics.
7. **Invites:** after `research-company`, give them a prefilled `/admin/invites/new?...` link (`create-tailored-invite`). Do not make them retype the research.
8. **Deploy** with the button in the README, or skill `deploy-vercel`, into a **new** Vercel project. The one extra step is a card under Vercel → AI Gateway so the free monthly credit can start. Do not buy AI Gateway credits.

---

## Conversation plan

A tailored invite's plan is written in three steps. Do not start from a fixed four (introduction, agent work, projects, close).

1. **Research the company and role** from public pages. Skill: `research-company`.
2. **Assess the whole portfolio** against what that recruiter needs. Read `content/projects/`, `content/about.md`, and `content/knowledge/`. For each case study, say whether it is strong evidence, weak evidence, or not worth a step.
3. **Write `research.plan` from that assessment.** One step per piece of evidence. The count and the order come from the assessment. A single case study can be two steps when the posting asks two different things. Skip a case study that does not earn a step.

Each step has:

| Field | Who sees it | What to write |
| --- | --- | --- |
| `title` | Visitor, in "Personalized for you" | A short readable title about the evidence. Not "Agent work", "The work", or "Close". |
| `goal` | Visitor, on the current step | One or two sentences. |
| `rationale` | Chat agent only | Why this step matters for this company and role, and which case study proves it. |
| `projectSlugs` | Agent | Real slugs from `content/projects/`. |

`POST /api/agent/invites` and `POST /api/agent/access-requests/:id/approve` reject a `research` object that has no plan, or a plan step with no rationale. Omit `research` for a plain invite. `generateDefaultPlan` in `src/lib/plan.ts` is only the fallback when no plan was stored. Its titles name the person and the case studies.

The last step should address the role and ask them to email. No Calendly. Do not invent metrics.

## Machine API (summary)

`Authorization: Bearer $REPORT_API_TOKEN` on all `/api/agent/*` routes. Key flows: `POST /api/agent/invites` (create lead + invite; a `research` package must include `plan` with a rationale on every step), `GET /api/agent/invites`, `GET /api/agent/jobs`, `GET /api/agent/report`, access-request approve/deny. A create or approve response includes `magicUrl` (the link to send), plus `url` and `password` if they want the visitor to type it. Schema: `src/lib/lead-intake.ts` (`inviteBody`) and `src/lib/research/package.ts` (`researchInput`, `generatedPlanError`). Skills: `research-company`, `create-tailored-invite`, `create-invite`, `track-applications`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->