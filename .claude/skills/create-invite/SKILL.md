---
name: create-invite
description: Create a personal invite via /admin or the /api/agent machine API, including passwords, slugs, and SITE_URL share links.
---

# Create an invite

Personal invites give a visitor `/i/<slug>` and a unique password (three words + two digits). Set **`SITE_URL`** so printed links are correct.

## Option A — Admin UI

1. Sign in at `/admin/login`
2. Use the invites / leads UI to create a visitor
3. Copy the personal link and password from the UI
4. Share: `{SITE_URL}/i/<slug>` + password out of band

## Option B — Machine API

Requires `REPORT_API_TOKEN` in the deployment.

```bash
BASE="$SITE_URL"
AUTH="Authorization: Bearer $REPORT_API_TOKEN"

curl -s -X POST "$BASE/api/agent/invites" \
  -H "$AUTH" -H 'content-type: application/json' \
  -d '{
    "name": "Jane Doe",
    "company": "Acme",
    "role": "Staff Product Designer",
    "email": "jane@acme.com"
  }'
```

Response includes `url`, `password`, `slug`, `inviteId`. Password is shown **once**.

Other useful routes:

- `GET /api/agent/invites` — list
- `POST /api/agent/invites/:id/revoke` — revoke
- `POST /api/agent/access-requests/:id/approve` — from access request

Full payloads: `README.md` and `AGENTS.md`.

## Demo invite

- Set `DEMO_INVITE_PASSWORD` → `npm run seed:demo` or create in **Demo account** on `/admin`
- `OPEN_DEMO=true` enables passwordless `/demo` when the route is present (starter)

## Checklist

- [ ] `SITE_URL` matches deployment
- [ ] Invite not expired/revoked
- [ ] Research package optional (`research` on POST) for tailored inbox