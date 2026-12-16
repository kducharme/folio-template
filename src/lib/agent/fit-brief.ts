import "server-only";

import { generateText, Output } from "ai";
import { z } from "zod";

import type { Block, ToolResult } from "@/components/blocks/schema";
import { companyOf, getProjects } from "@/lib/content";
import { workHref } from "@/lib/paths";
import { validSources } from "@/lib/sources";

import { reasoningModel } from "./model";
import { staticInstructions } from "./system-prompt";

/* ── Fit brief ────────────────────────────────────────────────────────────────
   A visitor pastes a job description; this maps each thing the role needs to
   evidence in the designer's notes, with the passage it came from. It runs as its own
   call (no tools, structured output) over the same content the agent reads,
   then the server holds it to the evidence: a "strong" match with no real
   source becomes "partial", a "partial" with none becomes a gap. Gaps are
   shown, not hidden; an honest brief is the point.
   ─────────────────────────────────────────────────────────────────────────── */

export const STRENGTHS = ["strong", "partial", "gap"] as const;
type Strength = (typeof STRENGTHS)[number];

const briefSchema = z.object({
  role: z.string().max(120).describe("The role's title, from the description"),
  company: z.string().max(80).nullable().describe("The hiring company, if named"),
  summary: z
    .string()
    .max(400)
    .describe("Two sentences in the first person: where they're strongest for this role, and the honest gap"),
  requirements: z
    .array(
      z.object({
        requirement: z.string().max(140).describe("One thing the role needs, in a few words"),
        strength: z.enum(STRENGTHS),
        evidence: z
          .string()
          .max(280)
          .describe("First person, one or two sentences, only from the content. For a gap, what's closest or why it's new"),
        sources: z.array(z.string()).max(3).describe("Source ids from the content backing the evidence"),
        projects: z.array(z.string()).max(2).describe("Slugs of the projects that best show it"),
      }),
    )
    .min(3)
    .max(8),
  questions: z
    .array(z.string().max(100))
    .max(3)
    .describe("Questions the hiring manager could ask the designer to test the fit, in their voice"),
});

export type FitBrief = z.infer<typeof briefSchema>;

const LABEL: Record<Strength, string> = { strong: "Strong", partial: "Partial", gap: "Gap" };

/** Evidence has to point at something real, or it isn't evidence. */
function holdToEvidence(brief: FitBrief): FitBrief {
  const known = new Set(getProjects().map((p) => p.slug));
  return {
    ...brief,
    requirements: brief.requirements.map((r) => {
      const sources = validSources(r.sources);
      const strength: Strength = sources.length
        ? r.strength
        : r.strength === "strong"
          ? "partial"
          : "gap";
      return { ...r, sources, strength, projects: r.projects.filter((p) => known.has(p)) };
    }),
  };
}

export async function writeFitBrief(input: { jobDescription: string; company?: string; role?: string }) {
  const model = await reasoningModel();
  if (!model) throw new Error("No model available for the fit brief");
  const { output } = await generateText({
    model,
    output: Output.object({ schema: briefSchema }),
    system: staticInstructions(),
    prompt: `A visitor shared a role they're hiring for. Write a fit brief: the three to eight things this role needs most, and for each, how well my experience matches, judged only from the content above.

- strong: the content shows me doing this directly, with a specific project or result.
- partial: related experience, or he's done part of it.
- gap: the content doesn't show it. Say so plainly; never stretch.
Cite source ids exactly as they appear in the content ([source: …] markers, or companies/<slug>). Never invent numbers. Keep confidential projects as vague as the content is.
${input.company ? `\nCompany: ${input.company}` : ""}${input.role ? `\nRole: ${input.role}` : ""}

Job description:
"""
${input.jobDescription.slice(0, 7000)}
"""`,
  });
  return holdToEvidence({
    ...output,
    company: output.company ?? input.company ?? null,
    role: output.role || input.role || "This role",
  });
}

/** The brief as blocks, opened in the panel. */
export function fitBriefResult(brief: FitBrief): ToolResult {
  const counts = Object.fromEntries(STRENGTHS.map((s) => [s, brief.requirements.filter((r) => r.strength === s).length]));
  const gaps = brief.requirements.filter((r) => r.strength === "gap");
  const allSources = [...new Set(brief.requirements.flatMap((r) => r.sources))].slice(0, 8);
  const projects = [...new Set(brief.requirements.flatMap((r) => r.projects))].slice(0, 3);
  const title = brief.company ? `${brief.role} at ${brief.company}` : brief.role;

  const blocks: Block[] = [
    { kind: "callout", tone: "info", title: "In short", body: brief.summary },
    {
      kind: "metric",
      title: "How the role maps to my work",
      items: [
        { label: "Strong matches", value: String(counts.strong) },
        { label: "Partial", value: String(counts.partial) },
        { label: "Gaps", value: String(counts.gap) },
      ],
    },
    {
      kind: "table",
      sources: allSources,
      columns: [
        { key: "requirement", label: "The role needs" },
        { key: "fit", label: "Fit" },
        { key: "evidence", label: "My evidence" },
      ],
      rows: brief.requirements.map((r) => ({ requirement: r.requirement, fit: LABEL[r.strength], evidence: r.evidence })),
    },
  ];
  if (gaps.length) {
    blocks.push({
      kind: "callout",
      tone: "caution",
      title: "Where I'd be learning",
      body: gaps.map((g) => `${g.requirement}: ${g.evidence}`).join("\n\n").slice(0, 1200),
    });
  }
  const actions = [
    ...projects.flatMap((slug) => {
      const p = getProjects().find((x) => x.slug === slug);
      const c = p && companyOf(p);
      return p && c ? [{ type: "link" as const, label: `${p.company}: ${p.nav ?? p.title}`, href: workHref(c.slug, p.slug) }] : [];
    }),
    ...brief.questions.slice(0, Math.max(0, 4 - projects.length)).map((q) => ({ type: "prompt" as const, label: q, prompt: q })),
  ].slice(0, 4);
  if (actions.length) blocks.push({ kind: "actions", items: actions });

  return { thread: [], panel: { title: "Fit brief", subtitle: title, blocks } };
}
