<!-- GENERATED from skills/create-tailored-invite/SKILL.md. Edit that file, then run npm run sync-skills. -->
---
name: create-tailored-invite
description: Turn a saved company research package into a personal Folio invite via POST /api/agent/invites. Returns the link and a one-time password.
---

# Create a tailored invite

Run `skills/research-company/SKILL.md` first, unless `research/<slug>.json` is already there and the person has approved it.

## Voice

Write as the designer, first person.

- Lead with agent or AI work when the role asks for it and a real case study covers it. Otherwise lead with the closest real project.
- The closing ask is their email from `content/about.md`. Do not use Calendly or a scheduling link. LinkedIn can sit in the contact section of the site; it is not the ask in the invite.
- Do not add metrics that are not in `content/`.

## Payload

`POST {SITE_URL}/api/agent/invites`

Header: `Authorization: Bearer $REPORT_API_TOKEN` and `content-type: application/json`.

The body is `inviteBody` in `src/lib/lead-intake.ts`. Extra keys are rejected. `research` is the JSON object from `research/<slug>.json` (not a string).

```json
{
  "name": "Recipient Name",
  "email": "recipient@company.com",
  "company": "Company",
  "role": "Role title",
  "jobUrl": "https://example.com/jobs/123",
  "companyUrl": "https://example.com",
  "source": "assistant_sourced",
  "notes": "One line on why this person, from public info only.",
  "research": {}
}
```

`source` is one of `referral`, `recruiter`, `cold`, `assistant_sourced`, `access_request`. Use `assistant_sourced` unless they tell you otherwise.

`jobUrl`, `companyUrl`, and every `sourceUrl` inside `research` must be `http` or `https`. Omit a field you do not have. Do not send `null` for `email` if you have no email; omit it or send `""`.

Read `REPORT_API_TOKEN` from the environment inside the command. Do not print the token. If it is unset, **stop** and set one with the person (`openssl rand -hex 32` into `.env.local` and Vercel). Do not invent a token.

Locally, `SITE_URL` is `http://localhost:3100` and the dev server must be running (`npm run dev -- -p 3100`). One dev server at a time if it is using `.data/` (PGlite).

## Response

`201` includes `url`, `password`, `slug`, `inviteId`, `jobId`, and `research.findings`. The password is shown **once**.

- Tell the person the link and the password in the chat.
- Say you will not repeat the password or store it.
- Do not write the password into `research/`, the setup state file, a commit, or a log.
- If the API returns `422` and `rejected`, a visitor-facing field tripped the personal-details screen. Remove that wording and send again. Do not keep retrying a `401`.

A practice payload that parses is `skills/create-tailored-invite/example-payload.json`. It is a fixture, not a real company. Prefer the person's approved `research/<slug>.json` for anyone they will actually email.
