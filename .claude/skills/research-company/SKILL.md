<!-- GENERATED from skills/research-company/SKILL.md. Edit that file, then run npm run sync-skills. -->
---
name: research-company
description: Research a company and role from public sources and save a cited research package for a tailored Folio invite. Never invent facts.
---

# Research a company

Use this when the person has a company and a role (a job-posting URL or a name). The output is the input to `skills/create-tailored-invite/SKILL.md`.

## Rules

- Use public pages you can actually open: the posting, the company site, a product page, a design-team post, recent news. Record the URL you read.
- If you cannot open a page, say so. Do not fill the gap with a plausible fact.
- Do not research the **candidate's** home, family, health, politics, or religion. The API drops or rejects that language (`src/lib/research/package.ts`). Professional facts about the company and the role are fine.
- Hiring-manager names only if a public page lists them for this role. Otherwise omit the person.
- Confidence is `0` to `1`. Use `0.9` or higher only when the sentence is on the page you cite. Use `0.5` to `0.7` for a careful paraphrase. Findings under `0.5` are stored but the agent will not use them.

## Write two files

Slug the company as lowercase letters and hyphens (`northwind-labs`).

1. `research/<slug>.md` — notes a person can read.
2. `research/<slug>.json` — the API package. This file must match the schema below.

`research/` is gitignored except `research/README.md`. Do not commit these notes unless the person asks. They can contain hiring details.

### Markdown

```markdown
# Company — Role

- Posting: https://…
- Researched: YYYY-MM-DD

## Product
What they make, with a source link.

## Design org
What is public. "Not found" if it is not.

## Role
Requirements copied in spirit from the posting, not padded.

## Why our work matches
Which case-study slugs in `content/projects/` fit, and why. If none fit, say so.

## Unconfirmed
Anything you could not verify.

## Sources
- https://… — what that page established
```

### JSON schema

Validated by `researchInput` in `src/lib/research/package.ts`. Unknown keys are rejected. `sourceUrl` must be `http` or `https`.

```json
{
  "roleSummary": "Two or three sentences from the posting.",
  "company": "What the company does, from their site.",
  "audience": [
    {
      "finding": "One checkable sentence.",
      "sourceUrl": "https://example.com/posting",
      "confidence": 0.9
    }
  ],
  "emphasis": ["Lead with the case study that matches the role's main requirement."],
  "avoid": ["Do not claim a metric the portfolio does not state."],
  "tone": "Specific, first person, no hype.",
  "plan": [
    { "id": "intro", "title": "Hello", "goal": "Who the designer is, in two sentences." },
    { "id": "agent-work", "title": "Agent work", "goal": "The most relevant agent or AI case study, if they have one.", "projectSlugs": ["your-project-slug"] },
    { "id": "proof", "title": "The work", "goal": "One or two other projects that match the posting.", "projectSlugs": ["another-slug"] },
    { "id": "close", "title": "Close", "goal": "Invite them to write. Email is the ask." }
  ],
  "agentInstructions": "First person. Lead with agent work when the role asks for it. Close with the designer's email. Do not offer Calendly. Do not make LinkedIn the ask."
}
```

The visitor sees one continuous chat and a "Personalized for you" plan. Do not describe an inbox, inbox cards, or separate conversations. `plan` is that guide: start with intro, then agent work, then other projects, then close.

Limits that will fail the API if you ignore them: `plan` has 1 to 12 steps; `audience` has at most 30 findings; `emphasis` and `avoid` items are at most 300 characters.

`projectSlugs` must be real slugs from `content/projects/` frontmatter. Read those files before you name them.

Show the person the markdown and the **Unconfirmed** list. Wait for a yes before `create-tailored-invite`.

When they say yes, do not hand them a blank form. Build the prefilled admin link described in `skills/create-tailored-invite/SKILL.md` and give them that URL. They open it, fix anything wrong, and click create.
