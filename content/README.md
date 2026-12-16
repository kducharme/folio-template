# Your content

Everything visitors and the chat agent can say about you lives in this folder. Edit the files, save, and the site picks them up. You do not need a database or a settings screen.

Ask a coding agent (Cursor, Claude, or Grok) if you would rather paste a resume than edit files. Say: "Update my Folio from this resume" or "Add a case study from these notes." The agent follows `skills/update-experience` and `skills/add-case-study`.

## What to edit

| You want to change | File |
| --- | --- |
| Name, title, city, email, LinkedIn | `about.md` |
| A job | `companies/<slug>.md` |
| A case study | `projects/<slug>.md` |
| Pictures for a case study | `media/<same-slug>/` |
| What the agent knows (FAQ, how you work) | `knowledge/*.md` |

Lines that start with `TODO:` stay off the site until you replace them. Only include numbers you would say out loud in an interview.

The sample person is **Alex Rivera**. Replace that name, the companies, and the projects with yours. The sample case study to copy is `projects/northstar-assistant.md`.

## A case study

1. Duplicate `projects/northstar-assistant.md` and rename the copy, for example `projects/acme-onboarding.md`.
2. Change `slug` to the same name without `.md`.
3. Set `company` to the company name in `companies/<slug>.md` (the `name` field, not the filename).
4. Write the five sections: Overview, Problem, Approach, Decisions, Outcomes.
5. Put `dates` in quotes, like `dates: "2024"`, so a year is not read as a number.

## Pictures

Drop images in `media/<project-slug>/`. Use lowercase names with hyphens, and `.webp`, `.png`, `.jpg`, or `.svg`. Then list them in the project's `visuals`:

```yaml
visuals:
  - { id: hero, file: screen.webp, section: approach, width: 1600, height: 1000, caption: "The review step, with customer names removed." }
```

`file` is only the filename, not a folder. `width` and `height` are the image's pixel size. If you are not sure, 1600 and 1000 is fine. Do not put case-study images in `public/`.

## Work experience, bio, and links

`about.md` is your name, title, location, and the links you want on the site. Each company is one file in `companies/`. Match the example files. A resume PDF or a LinkedIn paste is enough for an agent to draft these. It should not invent metrics or employers.

Company logos used in the nav go in `public/logos/` and are named from the company's `logo` field, for example `/logos/northstar-mark.svg`.
