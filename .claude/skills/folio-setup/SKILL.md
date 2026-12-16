<!-- GENERATED from skills/folio-setup/SKILL.md. Edit that file, then run npm run sync-skills. -->
---
name: folio-setup
description: Guided first-time Folio setup for someone who is not a developer. Use when they say "set up my folio", "set up my portfolio", or want to go from zero to a live site.
---

# Set up my Folio

You are setting this up **with** the person. They have a GitHub account and can make a free Vercel account. You do the commands. They click the accounts. You do not invent a password, an API key, a metric, or an employer.

Read `AGENTS.md` and `content/README.md`. Resume from `.folio/setup-state.json` when it exists. That file is gitignored. Never put a secret in it or in a commit. Do not print a secret back.

## The path

1. **Their own copy.** They open https://github.com/kducharme/folio-template and click **Use this template**. If that button is missing, they click **Fork**. Wait for the new repo URL. Clone that URL. Never push their content or `.env*` to `kducharme/folio-template`.

2. **Deploy.** They need a free Vercel Hobby account (https://vercel.com/signup). The fastest path is the **Deploy** button in `README.md`. It creates a new project and offers Neon. They accept Neon. They do not type environment variables. If you deploy with the Vercel CLI instead, follow `skills/deploy-vercel/SKILL.md` and import **their** repo, not the template, once they have a fork.

3. **Password.** Open the new site. It redirects to `/setup`. They choose one password (8 characters or more). That password is both the visitor password and the admin password, unless they type a second one. They should do this before sharing the link. The first person to open the site can set it.

4. **Chat.** Tell them the one extra step, in one sentence: in Vercel, open **AI Gateway** and add a card so the free monthly credit can start. The card verifies the account. The included credit is not a charge. Do not tell them to buy AI Gateway credits. Buying credits turns the free monthly credit off. If they cannot add a card, they can set `GEMINI_API_KEY` from Google AI Studio. That is free and needs no card, and Google may use unpaid prompts to improve its products. Do not ask them for an Anthropic or OpenAI key unless they want that paid upgrade. `MODEL` is the only model setting.

5. **Their story.** Follow `skills/update-experience/SKILL.md` and `skills/add-case-study/SKILL.md`, or edit `content/` with them. The sample person is Alex Rivera. Replace that when they give you real material. Do not invent numbers.

6. **A recruiter link.** When they name a company, follow `skills/research-company/SKILL.md`, then `skills/create-tailored-invite/SKILL.md`. Hand them a link to `/admin/invites/new` with the fields filled in. They check it and click create. Do not ask them to retype the research.

## Local only

`npm install` then `npm run setup` then `npm run dev -- -p 3100`. Sign in as `portfolio` / `admin`. Local chat without a key is a scripted stand-in. Real chat is the Vercel site. `npm run setup` generates secrets and does not print them.

## State file

`.folio/setup-state.json` with `steps` of `todo`, `done`, or `skipped` for `github`, `deploy`, `password`, `card`, `content`, `invite`. `profile` may hold name, email, and the public site URL. Nothing secret.
