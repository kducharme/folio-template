# Research notes

`skills/research-company` writes one markdown file and one JSON file per company here.

Those notes are gitignored. They can name a hiring manager or quote a posting, so they stay on your machine unless you decide to commit them.

The JSON shape is the `research` object on `POST /api/agent/invites`, checked by `src/lib/research/package.ts`. A fake payload used by the walkthrough lives in `skills/create-tailored-invite/example-payload.json`.
