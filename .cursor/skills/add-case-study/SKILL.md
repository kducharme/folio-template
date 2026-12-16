<!-- GENERATED from skills/add-case-study/SKILL.md. Edit that file, then run npm run sync-skills. -->
---
name: add-case-study
description: Add a new case study project page with correct Markdown frontmatter, company match, and media under content/.
---

# Add a case study

Read `content/README.md`. They can paste notes, a doc, or drop images in chat. You write the files. Copy `content/projects/northstar-assistant.md` as the shape. Do not invent a metric. Images go in `content/media/<project-slug>/` and `visuals.file` is the filename only.

## 1. Company

Ensure `content/companies/<company-slug>.md` exists. If not, create it with frontmatter matching siblings (`name`, dates, role, summary).

## 2. Project file

Create `content/projects/<project-slug>.md`:

```yaml
---
title: …
slug: <project-slug>          # usually matches filename
company: <Company Name>        # must match company file’s display name field
logo: /logos/…                 # if used elsewhere
order: …                       # sort under company
nav: …                         # short tab label
role: …
dates: …
summary: …
previewSummary: "…"            # optional card text
badges: []
tags: []
impact:
  - { label: "…", value: "…", note: "…" }
confidential: false
visuals:
  - { id: unique-id, file: name.webp, section: overview, width: 1360, height: 760, caption: "…" }
---
```

Body sections (required pattern):

- `## Overview`
- `## Problem`
- `## Approach`
- `## Decisions`
- `## Outcomes`

Avoid `TODO:` in finished content.

## 3. Media

- Add files to `content/media/<project-slug>/`
- Prefer WebP; keep paths in `visuals` only
- Served to signed-in visitors via `/api/media/[slug]/[file]`

## 4. Check

- `/work/<company-slug>/<project-slug>` renders
- Nav order under company looks correct
- Agent can discuss the new project (content reloads each turn)

## Reference

See `content/projects/northstar-assistant.md` for a full example, then replace that starter copy with the owner's real project.
## Pitfall
Quote year-only `dates` in YAML (e.g. `dates: "2024"`) so gray-matter does not parse them as numbers.
