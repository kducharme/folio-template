<!-- GENERATED from skills/create-tailored-invite/SKILL.md. Edit that file, then run npm run sync-skills. -->
---
name: create-tailored-invite
description: Turn company research into a prefilled admin invite link. The person reviews it and clicks create. POST /api/agent/invites only when they ask the agent to create it.
---

# Create a tailored invite

Run `skills/research-company/SKILL.md` first, unless `research/<slug>.json` is already there and the person has approved it.

## Default: a prefilled link

Do not ask them to retype the research into the admin form.

Build this URL and give it to them. They must already be signed in as admin (or they sign in, and the `next` parameter brings them back).

`{SITE_URL}/admin/invites/new?name=&email=&company=&role=&jobUrl=&companyUrl=&linkedin=&notes=&welcome=&projects=`

| Param | What to put |
| --- | --- |
| `name` | The recruiter or hiring contact. If you only have a team name, use that and say so. |
| `email` | Their work email, or omit. |
| `company` | Company name. |
| `role` | The role title from the posting. |
| `jobUrl` | The posting, `https` only. |
| `companyUrl` | The company site, `https` only. |
| `linkedin` | A public profile URL, or omit. |
| `notes` | One private line for the owner. Not shown to the visitor. |
| `welcome` | The tailored hello, first person, from the research and from real case studies. |
| `projects` | Comma-separated slugs from `content/projects/` that you want the chat to lead with. |

URL-encode every value. Keep `welcome` and `notes` under 500 characters. The form drops control characters, rejects non-http URLs, and ignores project slugs that are not real case studies. The page is admin-only.

Say: open this, fill anything still blank, click **Create invite**. The result leads with a one-click link (`/i/<slug>#k=<password>`). They land on the welcome page with the password filled in and tap Sign in. The page and the password are shown underneath, once, for anyone who wants that extra step. Do not put the password in `research/` or in git.

Use `POST /api/agent/invites` only when they explicitly want you to create the invite yourself and `REPORT_API_TOKEN` is already set. Read the token inside the command. Do not print it. If it is unset, use the link above instead of asking them to mint a token.

## Voice

Write as the designer, first person.

- Lead with agent or AI work when the role asks for it and a real case study covers it. Otherwise lead with the closest real project.
- The closing ask is their email from `content/about.md`. Do not use Calendly or a scheduling link. LinkedIn can sit in the contact section of the site; it is not the ask in the invite.
- Do not add metrics that are not in `content/`.

## Payload

`POST {SITE_URL}/api/agent/invites`

Header: `Authorization: Bearer $REPORT_API_TOKEN` and `content-type: application/json`.

The body is `inviteBody` in `src/lib/lead-intake.ts`. Extra keys are rejected. `research` is the JSON object from `research/<slug>.json` (not a string).

`research.plan` is required. Every step needs a `rationale`. The API returns `422` without them. The plan is the one the research skill wrote from the portfolio assessment: variable length, specific titles, not "Agent work" / "The work" / "Close". A plain invite omits `research` and is a different skill.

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

Read `REPORT_API_TOKEN` from the environment inside the command. Do not print the token. If it is unset, go back to the prefilled `/admin/invites/new` link. Do not invent a token.

Locally, `SITE_URL` is `http://localhost:3100` and the dev server must be running (`npm run dev -- -p 3100`). One dev server at a time if it is using `.data/` (PGlite).

## Response

`201` includes `magicUrl`, `url`, `password`, `slug`, `inviteId`, `jobId`, and `research.findings`. The password is shown **once**.

- Tell the person `magicUrl`. That is the link to send. The welcome page fills the password from the fragment, and the visitor taps Sign in.
- `url` and `password` are the secondary option: the page without the key, plus the password to type.
- Say you will not repeat the password or store it.
- Do not write the password, or `magicUrl`, into `research/`, the setup state file, a commit, or a log.
- If the API returns `422` and `rejected`, a visitor-facing field tripped the personal-details screen. Remove that wording and send again. Do not keep retrying a `401`.

A practice payload that parses is `skills/create-tailored-invite/example-payload.json`. It is a fixture, not a real company. Prefer the person's approved `research/<slug>.json` for anyone they will actually email.
