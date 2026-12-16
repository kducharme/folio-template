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

## Portfolio assessment
Read every case study in `content/projects/`, plus `content/about.md`. For each project, say strong, weak, or skip, against a specific ask from the posting. This assessment decides the plan. Do not start from four slots.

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
    {
      "id": "citations",
      "title": "Citations they can check",
      "goal": "One case study where the product shows its sources before anyone trusts the answer.",
      "rationale": "The posting asks for verifiable output. This case study is the strongest match, so it is the first step. Say which ask and which slug.",
      "projectSlugs": ["your-project-slug"]
    },
    {
      "id": "note",
      "title": "The role, then email",
      "goal": "Address the posting in a sentence, then ask them to email. No scheduling link.",
      "rationale": "The last step speaks to the role itself. Skip any case study that did not earn a step."
    }
  ],
  "agentInstructions": "First person. Follow the plan rationales. Close with the designer's email. Do not offer Calendly. Do not make LinkedIn the ask."
}
```

The visitor sees one continuous chat and a "Personalized for you" plan. Do not describe an inbox, inbox cards, or separate conversations.

`plan` is required when this package is sent to the invite API. Write it from the portfolio assessment:

1. Research the company and the role.
2. Judge every case study against what the recruiter needs. Mark each one strong, weak, or skip.
3. Chunk the conversation into steps that show the strongest evidence. The number of steps and their order come from that judgment, not from a template of four. One case study can be two steps when the posting has two different asks. Leave out a case study that does not earn a step.

Each step needs `title`, `goal`, and `rationale`. The title is short and specific (what the visitor reads). The goal is one or two sentences they may see. The rationale is for the chat agent: why this step matters for this company and role. Do not use the titles "Agent work", "The work", "Projects", or "Close".

`projectSlugs` must be real slugs from `content/projects/` frontmatter. Read those files before you name them.

Limits that will fail the API if you ignore them: a research package with no `plan`, a step with no `rationale`, `plan` longer than 12 steps, `audience` over 30 findings, `emphasis` and `avoid` items over 300 characters.

Show the person the markdown and the **Unconfirmed** list. Wait for a yes before `create-tailored-invite`.

When they say yes, do not hand them a blank form. Build the prefilled admin link described in `skills/create-tailored-invite/SKILL.md` and give them that URL. They open it, fix anything wrong, and click create.
