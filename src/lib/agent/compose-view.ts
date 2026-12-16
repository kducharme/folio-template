import "server-only";

import { generateText, Output } from "ai";
import { z } from "zod";

import { blockSchema, type Block } from "@/components/blocks/schema";
import { getProject } from "@/lib/content";
import { validSources } from "@/lib/sources";

import { knownNumbers, ungroundedNumbers } from "./grounding";
import { reasoningModel } from "./model";
import { staticInstructions } from "./system-prompt";

/* ── Composed views ───────────────────────────────────────────────────────────
   A visitor describes how they'd like to see a project ("just the numbers",
   "the decisions, for an engineering lead") and gets a page of blocks built
   for that. The model chooses and writes the blocks, but only from a few safe
   kinds, and the server holds them to the content: every block must cite a
   real passage, and a block quoting a number that appears nowhere in the designer's
   notes is dropped. What survives is saved as the visitor's own tab on the
   project page.
   ─────────────────────────────────────────────────────────────────────────── */

const cite = z.array(z.string()).min(1).max(4).describe("Source ids from the content this block draws on");

const viewSchema = z.object({
  title: z.string().max(32).describe("A short tab label for the view, two to four words"),
  blocks: z
    .array(
      z.discriminatedUnion("kind", [
        z.object({
          kind: z.literal("section"),
          sources: cite,
          title: z.string().max(80),
          body: z.string().max(1500).describe("Markdown, first person, the designer's voice"),
        }),
        z.object({
          kind: z.literal("metric"),
          sources: cite,
          title: z.string().max(80).optional(),
          items: z.array(z.object({ label: z.string().max(80), value: z.string().max(24) })).min(1).max(4),
        }),
        z.object({
          kind: z.literal("callout"),
          sources: cite,
          tone: z.enum(["info", "success"]),
          title: z.string().max(80).optional(),
          body: z.string().max(600),
        }),
        z.object({ kind: z.literal("quote"), sources: cite, text: z.string().max(400) }),
        z.object({
          kind: z.literal("timeline"),
          sources: cite,
          title: z.string().max(80).optional(),
          items: z
            .array(z.object({ when: z.string().max(40), title: z.string().max(100), detail: z.string().max(300).optional() }))
            .min(2)
            .max(8),
        }),
      ]),
    )
    .min(1)
    .max(8),
});

export type ComposedView = { title: string; blocks: Block[] };

export async function composeView(slug: string, request: string): Promise<ComposedView> {
  const project = getProject(slug);
  if (!project) throw new Error(`No project ${slug}`);
  const model = await reasoningModel();
  if (!model) throw new Error("No model available to compose a view");

  const { output } = await generateText({
    model,
    output: Output.object({ schema: viewSchema }),
    system: staticInstructions(),
    prompt: `A visitor on the page for "${project.title}" (slug ${slug}, ${project.company}) asked to see it a particular way:
"""${request.slice(0, 500)}"""

Compose that view as two to eight blocks, in the order they should read. Use only the content above, mostly this project's own sections; write in the first person; keep it tighter than the full case study. Every block cites the source ids it draws on, exactly as they appear in the content. Never invent or round numbers: a number appears only if the content states it. If the content can't support what they asked for, say so in a callout and show what it does have. Keep confidential projects as vague as the content is. No headings inside section bodies.`,
  });

  const numbers = knownNumbers();
  const blocks = output.blocks.flatMap((b) => {
    const sources = validSources(b.sources);
    if (!sources.length) return [];
    if (ungroundedNumbers(JSON.stringify({ ...b, sources: undefined }), numbers).length) return [];
    const parsed = blockSchema.safeParse({ ...b, sources });
    return parsed.success ? [parsed.data] : [];
  });
  if (!blocks.length) {
    blocks.push({
      kind: "callout",
      tone: "info",
      body: "I couldn't build that view from what I've written about this project. Try asking for it another way, or ask me in the chat.",
    });
  }
  return { title: output.title.trim() || "Your view", blocks };
}
