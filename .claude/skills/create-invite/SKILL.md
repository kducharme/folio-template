<!-- GENERATED from skills/create-invite/SKILL.md. Edit that file, then run npm run sync-skills. -->
---
name: create-invite
description: Create a Folio invite. Prefer a researched, tailored invite. A plain invite is the fallback when there is no company to research.
---

# Create an invite

For a real company and role, do **not** start here.

1. `skills/research-company/SKILL.md`
2. `skills/create-tailored-invite/SKILL.md`

That path attaches the research package, picks case studies, and returns a one-click link. The password is in the fragment and is shown once.

Use this skill only when they want a link with no company research (a friend, a generic share). Omit `research`. The visitor then gets a fallback plan whose titles name the case studies. Do not send a research package without a plan.

## Plain invite

`POST {SITE_URL}/api/agent/invites` with `Authorization: Bearer $REPORT_API_TOKEN`.

```json
{
  "name": "Jane Doe",
  "company": "Acme",
  "role": "Staff Product Designer",
  "email": "jane@example.com",
  "source": "referral"
}
```

The `201` body includes `magicUrl`, `url`, and `password`. Send `magicUrl`. The welcome page fills the password and the visitor taps Sign in. `url` plus `password` is there if they should type it instead. The password is shown once. Do not store it, or `magicUrl`, in the repo, and do not print the bearer token.

`GET /api/agent/invites` lists invites. `POST /api/agent/invites/:id/revoke` revokes one. `POST /api/agent/access-requests/:id/approve` approves a request-access row.

Set `SITE_URL` before you share a link. Locally that is `http://localhost:3100`.

They can also create a link while signed in at `/admin`.

After the invite exists, `skills/track-applications/SKILL.md` can read the job it created.
