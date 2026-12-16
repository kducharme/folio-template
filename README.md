# Folio

Folio is a portfolio site with a built-in AI agent: visitors sign in, browse your case studies, and chat with an assistant grounded in your real project write-ups and notes. You get personal invite links for recruiters, a simple **admin** dashboard for tracking opportunities, and optional automation via a machine API.

The **starter template** uses placeholder designer **Alex Rivera**. Swap the Markdown in `content/` and your env settings to make it yours.

**Coding agents:** read [`AGENTS.md`](./AGENTS.md) first — architecture, env vars, migrations, deploy, and a first-run checklist.

---

## Quick start

You need a GitHub account and a free [Vercel](https://vercel.com/signup) account. You do not need an API key.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fkducharme%2Ffolio-template&project-name=folio&repository-name=folio&demo-title=Folio&demo-description=A%20portfolio%20with%20an%20AI%20agent&demo-url=https%3A%2F%2Ffolio-template-demo.vercel.app%2Fdemo&products=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22neon%22%2C%22productSlug%22%3A%22neon%22%2C%22protocol%22%3A%22storage%22%7D%5D)

1. Click **Deploy**. On the next screen, accept **Neon** when Vercel offers the database. You do not type any environment variables.
2. When the site opens, it asks you to choose a password. That password signs visitors in and signs you in at `/admin`. Do this before you share the link.
3. One more step so the chat can answer: in the Vercel dashboard open **AI Gateway** and add a card. The card checks that the account is real. The included monthly credit is not a charge. Do not buy AI Gateway credits. Buying credits turns the free monthly credit off. If you cannot add a card, set `GEMINI_API_KEY` instead. That path is free and does not need a card. See [AI options](#ai-options).
4. Replace the sample designer (Alex Rivera) with your own story. See [Your content](content/README.md).

If **Use this template** is missing on GitHub, click **Fork** instead, then use your fork's URL in the deploy screen. Do not push your content back to `kducharme/folio-template`.

A coding agent can do the content for you. Paste this:

```
Follow AGENTS.md and skills/folio-setup/SKILL.md to set up my portfolio.
```

---

## Deploy notes

Create a **new** Vercel project. Do not point this starter at someone else's live portfolio.

## AI options

Set nothing and deploy. Chat uses Vercel AI Gateway. To swap providers, set **one** key. If more than one key is set, the first match wins: `ANTHROPIC_API_KEY`, then `OPENAI_API_KEY`, then `GEMINI_API_KEY` (or `GOOGLE_GENERATIVE_AI_API_KEY`), then `AI_GATEWAY_API_KEY`, then Gateway on Vercel with no key. `MODEL` is the model id for that choice. `AGENT_MODEL` is the same setting when `MODEL` is empty. A value that contains a slash, such as `google/gemini-2.5-flash-lite`, is a Gateway model. Direct providers ignore a slash id and use their default.

Checked against provider docs on 16 December 2026.

| Option | Cost | Needs a card? | Setup | Limits |
| --- | --- | --- | --- | --- |
| Vercel AI Gateway, the default | `google/gemini-2.5-flash-lite` is $0.10 per million input tokens and $0.40 per million output tokens (AI Gateway catalog, 16 December 2026). A typical turn is well under a cent, inside the team's $5 of free Gateway credit a month. `nvidia/nemotron-3.5-lightning-free` is $0, but it spends the reply on reasoning and that reasoning was shown to visitors, so it is not the default. | Yes. A card unlocks the free credit. It is a check, not a charge for that credit. Do not buy credits: buying them turns the monthly free credit off. | Deploy. Then Vercel → AI Gateway → add a card. No key. | Google may keep prompts. The model calls tools. `gemini-3.5-flash-lite` is not available until Gateway credits are purchased, and buying credits turns the monthly free credit off. If the allowance runs out, visitors still see the case studies and a short message. |
| Google Gemini, no card | $0 on the free tier of `gemini-3.8-flash` (input and output are free of charge). | No. | In [Google AI Studio](https://aistudio.google.com/) create an API key. Set `GEMINI_API_KEY`. | On the unpaid tier, Google uses prompts and replies to improve its products, and people may review them. Do not send secrets or personal data. In the EEA, UK, and Switzerland the paid data terms apply even on the free quota. Rate limits are per project and shown in AI Studio. Search grounding is not on the free tier. |
| OpenAI | You pay per token. Default model `gpt-5.6-terra`. | Yes, on the OpenAI account. | Set `OPENAI_API_KEY`. Optional `MODEL`. | Your bill. Tool calls use OpenAI's Responses API. |
| Anthropic | You pay per token. Default model `claude-sonnet-5-5`. | Yes, on the Anthropic account. | Set `ANTHROPIC_API_KEY`. Optional `MODEL`. | Your bill. This is the optional upgrade. Put a spending cap on the key before you turn on `OPEN_DEMO`. |
| AI Gateway key, not on Vercel | Same Gateway prices as above. | The Vercel team that owns the key still needs a card for the free credit. | Set `AI_GATEWAY_API_KEY`. Optional `MODEL` as `provider/model`. | Same as the Gateway row. |
| Groq free tier | $0 for the listed free models, which do support tools. | No, for the free plan. | Not wired in. | Groq's free plan is 8,000 tokens a minute and 100 requests a day (their rate-limit table, December 2026). This agent's prompt is larger than 8,000 tokens, so a turn does not fit. |
| OpenRouter `:free` models | $0 per token. Several list tool calling. | No, until you buy credits. | Not wired in. | 20 requests a minute and 50 a day without a credit purchase (OpenRouter, 16 December 2026). One chat turn that calls tools is several requests, so a shared portfolio runs out quickly. |

If chat cannot start, visitors still read the case studies. The page says what is missing in one sentence.

---

## What you edit

Your story is Markdown in [`content/`](content/README.md). Copy `content/projects/northstar-assistant.md` for a new case study, and drop pictures in `content/media/<project-slug>/`. A coding agent can do this from a resume or notes (`skills/update-experience`, `skills/add-case-study`). Lines marked `TODO:` stay off the site until you replace them. Use numbers you would say in an interview.

There is no CMS. `/admin` tracks invites and visitors. It does not edit case studies.

---

## Setup (local)

On Vercel you skip this. Locally:

```bash
npm install
npm run setup
npm run dev -- -p 3100
```

`npm run setup` creates `.env.local` and generates the secrets it can. It does not print them. With passwords unset, sign in as visitor `portfolio` and admin `admin`. Chat locally is a scripted stand-in until the site is deployed (or you add `ANTHROPIC_API_KEY`).

Optional later: `SITE_URL` for a custom domain, `OPEN_DEMO=true` (see [Security](#security)), `DEMO_INVITE_PASSWORD`.

---

## Invites

- **Shared password:** Visitors use `/login` with `PORTFOLIO_PASSWORD`.
- **Personal links:** `/i/<random-slug>#k=<password>` — one person. The fragment fills the password on their welcome page, and they tap Sign in. The browser does not send the fragment. The password is shown once, when you create the invite at `/admin/invites/new`. The page without the key still works if they type the password. A coding agent that researched a company should hand you that page with the fields already filled in. The link admits that person. It does not unlock a separate lock on individual case studies. Everyone who is signed in sees the work.
- **Access requests:** Visitors who land without a session see a request form; you approve in admin or via API.
- **Demo:** Set `DEMO_INVITE_PASSWORD` and run `npm run seed:demo`, or use **Demo account** in `/admin`. `OPEN_DEMO` is off unless you set it. With `OPEN_DEMO=true`, `/demo` signs each visit in as its own visitor with no password.

---

## Run locally

```bash
git clone https://github.com/kducharme/folio-template.git
cd folio-template
npm install
npm run setup
npm run dev -- -p 3100
```

Open [http://localhost:3100/login](http://localhost:3100/login). Without env passwords in development, defaults are visitor **`portfolio`** and admin **`admin`**.

```bash
npm run verify          # check env; optional HTTP probe
npm run db:migrate      # Neon / explicit migrate
```

---

## Scripts

| npm script | Purpose |
|------------|---------|
| `setup` | `.env.local`, `SESSION_SECRET`, migrate |
| `verify` | Validate configuration |
| `seed:demo` | Ensure demo invite when configured |
| `db:migrate` | Apply SQL in `drizzle/` |
| `hash-password` | Hash portfolio/admin passwords |

---

## Security

Before you deploy, and again before you make a fork public:

- `npm run setup` generates `SESSION_SECRET`, `CRON_SECRET`, `EVAL_SECRET`, and `REPORT_API_TOKEN` when they are empty. On Vercel, the build writes a session secret when `SESSION_SECRET` is unset. A new deploy then signs people out, so set `SESSION_SECRET` once if you want sessions to survive deploys. The passwords `portfolio` and `admin` work only in development. A production site with no saved password sends the first visitor to `/setup`. Do that yourself before you share the link.
- Store `PORTFOLIO_PASSWORD` and `ADMIN_PASSWORD` as `scrypt:` hashes from `npm run hash-password`. `/admin/login` rate-limits guesses the same way `/login` does.
- Leave `OPEN_DEMO` unset on a site you care about. When it is `true`, anyone who opens `/demo` gets a visitor session: case studies and the chat agent, not `/admin`, not other people's invites, and not the machine API. Chat is capped (defaults: 20 messages an hour and 60 a day per visitor, 150 a day per network, 1,500 a day for the whole site). Those caps are not a billing limit. The default model has no usage charge. If you set `ANTHROPIC_API_KEY` and turn `OPEN_DEMO` on, put a spending cap on that key.
- `ACCESS_REQUEST_WEBHOOK_URL` must be a public `https` URL. Private, link-local, and metadata addresses are not called, and redirects are not followed.
- `/api/agent/*` answers 401 when `REPORT_API_TOKEN` is unset. `/api/cron/*` answers 401 when `CRON_SECRET` is unset.

---

## License

MIT — see [LICENSE](./LICENSE).