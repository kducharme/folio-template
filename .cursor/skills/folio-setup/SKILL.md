<!-- GENERATED from skills/folio-setup/SKILL.md. Edit that file, then run npm run sync-skills. -->
---
name: folio-setup
description: Guided first-time Folio setup for someone who is not a developer. Use when they say "set up my folio", "set up my portfolio", or want to go from zero to a live site.
---

# Set up my Folio

You are setting up this portfolio **with** the person, in conversation. Assume they have never used a terminal, GitHub, or Vercel. You do the commands. They do the account clicks and paste keys when you stop and ask.

Read `AGENTS.md` for how the app works. This skill is the only path for a first-time setup. Use the other skills when you reach that step (`personalize`, `add-case-study`, `deploy-vercel`, `research-company`, `create-tailored-invite`).

## Rules

- Resume from `.folio/setup-state.json` when it exists. Create it on the first step. It is gitignored. Update it after every step. Never put a secret, password, token, or API key in that file or in any file you commit.
- After they paste a secret, say it was saved. Do not print it back, do not echo it in a command they will see, and do not commit `.env.local` or `.env*`.
- Stop at every **Stop** below and wait. Do not invent a key, click through a signup for them, or guess a password.
- Do not invent metrics, employers, or quotes. If a number is not in something they gave you, leave it out and tell them what is unconfirmed.
- Talk in plain sentences. Explain a tool the first time you use it.

## State file

`.folio/setup-state.json`:

```json
{
  "version": 1,
  "updatedAt": "ISO-8601",
  "steps": {
    "prereqs": "todo",
    "github": "todo",
    "clone": "todo",
    "setup": "todo",
    "secrets": "todo",
    "personalize": "todo",
    "vercel": "todo",
    "neon": "todo",
    "anthropic": "todo",
    "deploy": "todo",
    "verify": "todo",
    "invite": "todo"
  },
  "profile": { "name": "", "email": "", "siteUrl": "" }
}
```

Each step is `todo`, `done`, or `skipped`. `profile` may hold their name, email, and site URL. Nothing else that is secret.

## 1. Prerequisites (`prereqs`)

Check `node -v` (need 20 or newer), `git --version`, and `npm -v`.

If something is missing, tell them what it is in one sentence and how to install it (nodejs.org for Node, which includes npm; git-scm.com for Git). **Stop** until the command works.

## 2. GitHub (`github`)

They need a GitHub account so the site has a copy of the code Vercel can deploy.

**Stop.** Ask them to sign in at https://github.com and say when they are in. If they do not have an account, send them to https://github.com/signup and wait.

## 3. Their own copy (`clone`)

They should not work in someone else's folder.

**Stop.** Ask them to open https://github.com/kducharme/folio-template and click **Use this template** (or **Fork**). They name the new repo. Wait until they paste the new repo URL.

Then clone that URL, `cd` into it, and continue there. If you are already inside a fresh clone of their repo, say so and move on.

## 4. Local setup (`setup`)

From the repo root:

```bash
npm install
npm run setup
```

`npm run setup` creates `.env.local`, generates `SESSION_SECRET` if it is empty, and migrates only when `DATABASE_URL` is set. Locally, with no database URL, the app uses a database in `.data/`. Do not print `SESSION_SECRET`.

Set `SITE_URL=http://localhost:3100` in `.env.local` for local invite links.

## 5. Passwords and keys (`secrets`)

Explain each one, then collect it.

| What | Why | How |
| --- | --- | --- |
| Visitor password | What a guest types at `/login` if they do not have a personal link | They pick it. You run `npm run hash-password -- '…'` and put the `scrypt:` line in `PORTFOLIO_PASSWORD`. |
| Admin password | Unlocks `/admin` (invites and the job list). Different from the visitor password. | Same hash command, stored as `ADMIN_PASSWORD`. |
| `CRON_SECRET` | Lets the host run a daily job. A long random string. | `openssl rand -hex 32`. Save it. Do not print it back. |
| `REPORT_API_TOKEN` | Lets **their** agent create invites later. Optional until they want tailored invites. Recommend turning it on. | `openssl rand -hex 32`. Save it in `.env.local`. Do not print it back. |
| Anthropic key | The chat agent. See step 9. | They paste it. You store it. You do not print it. |

Development only: if they are just clicking around on their own computer before deploy, unset passwords mean visitor `portfolio` and admin `admin`. Say that out loud once. Those defaults do not work on the live site.

**Stop** for each password and key. Mark `secrets` done only after the hashes are in `.env.local`.

## 6. Make it theirs (`personalize`)

Follow `skills/personalize/SKILL.md` and `skills/add-case-study/SKILL.md`.

Interview, one topic at a time:

1. Name, title, city or "remote", and the email they want on the site.
2. A photo. They drop a file. Save it as `public/avatar.jpg` (or png) and set `AVATAR_PATH` in `.env.local`. Do not download a face from the web.
3. Roles and employers they actually held.
4. Case studies. They can paste a resume, a LinkedIn URL, an old portfolio link, or rough notes.

Write `content/about.md`, `content/companies/*.md`, `content/projects/*.md`, and a short `content/knowledge/background.md` in first person. Remove Alex Rivera, Northstar, Meridian, and any "(example)" metric.

If a fact is not in their material, leave it out and add a line to your reply: **Unconfirmed:** what you would need. Never invent a percentage, a quote, or a launch date.

**Stop** and read the bio and one case study back in plain language. Wait until they say it sounds like them.

Put their name and email in the state file's `profile`.

## 7. Vercel (`vercel`)

Vercel is the host. It builds the site when they push.

**Stop.** Ask them to create a free account at https://vercel.com/signup (GitHub login is fine) and say when they are in.

Follow `skills/deploy-vercel/SKILL.md`. Create a **new** project from **their** repo. Do not attach this to anyone else's project.

## 8. Database (`neon`)

The live site needs Postgres. They do not sign up for Neon themselves.

**Stop.** In the Vercel project, add the **Neon** integration and accept the prompts. That sets `DATABASE_URL`. Wait until they say it is connected.

## 9. Anthropic (`anthropic`)

The chat calls Anthropic. Without a key, the live agent cannot answer.

**Stop.** Send them to https://console.anthropic.com/settings/keys. Ask them to create a key and, **before pasting it**, set a monthly spending cap. A new site can start at about **$20 to $50**. They can raise it later. `OPEN_DEMO` must stay off unless they accept that strangers can spend the key up to the chat limits.

They paste the key. Store it as `ANTHROPIC_API_KEY` in `.env.local` and in the Vercel project. Do not print it.

Also set on Vercel, from the values already saved, without reading them back: `SESSION_SECRET`, hashed `PORTFOLIO_PASSWORD`, hashed `ADMIN_PASSWORD`, `CRON_SECRET`, `REPORT_API_TOKEN` if they opted in, and `SITE_URL` as their `https://….vercel.app` URL (no trailing slash).

## 10. Deploy (`deploy`)

Push the content changes to their repo (not secrets). Deploy. The build runs migrations.

**Stop** if Vercel asks them to approve a login or a git connection.

## 11. Verify (`verify`)

```bash
npm run verify
npm run verify -- --production
```

Then check the live site:

- `/login` loads.
- `/admin/login` loads.
- `/demo` redirects to login when `OPEN_DEMO` is unset.
- Sign in as admin with the password they chose (do not type it into the chat again) and confirm the dashboard opens.

Fix failures using `skills/troubleshoot/SKILL.md`. Do not announce success until a page actually loads.

## 12. First invite (`invite`)

Ask if they have a company and role they want to send the site to.

- If yes, run `skills/research-company/SKILL.md`, then `skills/create-tailored-invite/SKILL.md`.
- If not, offer one practice invite to themselves (their own email, company "Practice"). Say it is a rehearsal. Still run the two skills so the payload is real.

The password comes back once. Give it to them in the chat and tell them you will not repeat it or save it in the repo. They should send the link and password in a private message.

## You're live

Close with:

- The public site URL and `/admin`
- How a guest gets in (shared password, or a personal link)
- The sentence they can say later: "Research <company> for <role> and make me an invite."
- That they can stop anytime and come back; you will read `.folio/setup-state.json`
- Anything still **Unconfirmed**

Mark every finished step `done`.
