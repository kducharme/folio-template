<!-- GENERATED from skills/update-experience/SKILL.md. Edit that file, then run npm run sync-skills. -->
---
name: update-experience
description: Rewrite the portfolio bio, links, and work experience from pasted text, a resume PDF, or a LinkedIn export. Use when they want to update about.md or companies, not a single case study.
---

# Update experience

Read `content/README.md` first. This replaces starter copy (Alex Rivera) or updates the owner's story. It does not add a case study. For that, use `skills/add-case-study/SKILL.md`.

## What you can take from them

Any of these is enough. Do not ask them to learn the file format.

- Pasted bio, LinkedIn About, or a job list
- A resume PDF or `.docx` they put in the repo or attach in chat. Read the text. For a PDF, use the project's existing `unpdf` dependency in a one-off command if a normal read fails. Do not commit the resume.
- A LinkedIn profile export (the PDF or the text they paste)

## Write

- `content/about.md` — name, title, location, email, LinkedIn, a short bio, what they're looking for. Keep the frontmatter shape of the current file.
- `content/companies/<slug>.md` — one file per employer they actually held. Fields: `name`, `slug`, `order`, `role`, `dates` (quote a year, `dates: "2024"`), `summary`, and a short `## What I do here` section.
- `content/knowledge/background.md` and `content/knowledge/tldr.md` in the first person, only from what they gave you.

Remove Alex Rivera, Northstar, and Meridian when the owner has replaced them. Leave a sample file in place if they have not given you a replacement yet, and say so.

## Do not

- Invent a metric, a launch date, a quote, or an employer.
- Put a resume file, a home address, or a phone number in `content/` unless they explicitly want it on the public site.
- Change auth, the database, or deploy settings.

## Check

Read the bio and the company list back in plain sentences. Wait until they say it sounds like them. Then open `/about` and `/work` if the dev server is running.
