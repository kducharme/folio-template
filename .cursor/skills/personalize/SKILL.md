<!-- GENERATED from skills/personalize/SKILL.md. Edit that file, then run npm run sync-skills. -->
---
name: personalize
description: Interview the portfolio owner and rewrite content/ and knowledge files for their bio, companies, projects, and metrics (starter placeholder Alex Rivera).
---

# Personalize Folio content

Goal: replace starter placeholder **Alex Rivera** (and any sample employers) with the owner’s real story while keeping valid frontmatter and file layout.

## Interview the owner

Collect:

- Name, title, location, email, LinkedIn (`content/about.md`)
- Each employer: slug, dates, role line, short summary (`content/companies/`)
- Per project: title, slug, company key, nav label, order, role, dates, summary, badges, tags, impact metrics, confidential flag (`content/projects/`)
- Knowledge: background, how they work, design philosophy, FAQ answers (`content/knowledge/`)
- Which case studies to drop vs add

Confirm every **impact number** with the owner — the agent quotes them verbatim.

## Edit rules

- Match existing frontmatter schema (see any `content/projects/*.md` example).
- Remove or replace `TODO:` lines (hidden on site until gone).
- Put images in `content/media/<project-slug>/`; reference in `visuals` with `id`, `file`, `section`, `width`, `height`, `caption`.
- Company slugs in projects must match `content/companies/<slug>.md` filename (without `.md`).
- Do not put case study images in `public/`.

## Verify

- `npm run dev` and open each company and project route under `/work/…`
- Chat smoke-test: agent should reference new employer names, not Alex Rivera
- `npm run typecheck` if routes or imports changed

## Do not

- Change auth, database schema, or deploy targets during personalization unless asked
- Invent metrics or client names the owner did not approve
## Pitfall
Quote year-only `dates` in YAML (e.g. `dates: "2024"`) so gray-matter does not parse them as numbers.
