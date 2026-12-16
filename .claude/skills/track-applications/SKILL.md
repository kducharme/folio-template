<!-- GENERATED from skills/track-applications/SKILL.md. Edit that file, then run npm run sync-skills. -->
---
name: track-applications
description: Read Folio's job tracker and activity report, and keep follow-up notes next to company research. Use when the person asks where an application stands.
---

# Track applications

Creating a tailored invite (`POST /api/agent/invites`) inserts a job. The API can **list** those jobs. It cannot change pipeline status. Do not pretend a status update was saved if you only wrote it in chat.

## Read

`Authorization: Bearer $REPORT_API_TOKEN`. Do not print the token.

- `GET {SITE_URL}/api/agent/jobs` — newest first. Optional `?status=` and `?updatedSince=` (ISO date).
- `GET {SITE_URL}/api/agent/jobs/{jobId}` — posting text, company, contacts, invites, whether research is attached.
- `GET {SITE_URL}/api/agent/report` — who opened the site and what they did. Your own demo invite is left out.

Status values stored on a job (`src/lib/db/schema.ts`):

`interested`, `preparing`, `applied`, `recruiter_screen`, `interviewing`, `work_trial`, `offer`, `rejected`, `withdrawn`, `ghosted`.

A new invite starts as `interested`.

## Follow-ups you can keep

Append a dated note to `research/<slug>.md` under `## Follow-ups`:

```markdown
## Follow-ups

- 2026-12-16 — Invite sent. Link shared by email. Status in Folio: interested.
```

Tell the person the tracker will keep saying `interested` until a status-update API exists. Offer to draft the follow-up email. Do not invent a reply they have not received.

`/admin` shows invites and whether a link is active. It is not a stage editor.
