import "server-only";

import { convertToModelMessages, generateText, isStepCount, Output, streamText, type UIMessage } from "ai";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "@/lib/db";

import { ungroundedNumbers } from "./grounding";
import { activeLearnings } from "./learnings";
import { modelIdFor } from "./chat-backend";
import { agentModel, backend, utilityModel, type Backend } from "./model";
import { designerBranding, realDesignerPhrase } from "@/lib/designer";
import { staticInstructions, visitorInstructions } from "./system-prompt";
import type { InboxItem } from "@/lib/inbox-types";

import { describeShown, emptyShown, type Shown } from "./shown";
import { buildTools } from "./tools";
import { dropTrailingPointer, endAtQuestions, stopAtComplete, stopAtQuestions } from "./turn-end";

/* ── Evals ────────────────────────────────────────────────────────────────────
   One case = one visitor message, run through the same model, instructions
   and tools as a real turn, as a dedicated off-the-record visitor. Checked
   in code (which tools ran, phrases that must or must never appear, every
   number grounded in the content, first person, no narrating the interface)
   and by a judge model against the case's rubric. scripts/eval.mts runs the
   suite and writes content/evals/latest.json, which Agent → Evals shows.
   ─────────────────────────────────────────────────────────────────────────── */

export const evalCase = z.object({
  id: z.string(),
  category: z.string(),
  prompt: z.string(),
  viewing: z.object({ path: z.string(), label: z.string() }).optional(),
  /** Earlier turns, as prose, for cases about what comes next. */
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string() })).optional(),
  /** What those turns put on screen (lib/agent/shown). */
  shown: z
    .object({
      highlights: z.boolean().optional(),
      timeline: z.boolean().optional(),
      contact: z.boolean().optional(),
      cards: z.array(z.string()).optional(),
    })
    .optional(),
  expect: z
    .object({
      tools: z.array(z.string()).optional(),
      anyTools: z.array(z.string()).optional(),
      noTools: z.array(z.string()).optional(),
      include: z.array(z.string()).optional(),
      exclude: z.array(z.string()).optional(),
    })
    .default({}),
  judge: z.string(),
});
export type EvalCase = z.infer<typeof evalCase>;

export type Check = { name: string; pass: boolean; detail?: string };
export type EvalResult = {
  id: string;
  category: string;
  prompt: string;
  pass: boolean;
  checks: Check[];
  text: string;
  tools: string[];
  notes?: string[];
  blocks?: string[];
  ms: number;
  judge?: { score: number; reason: string };
};

const NARRATION = /\b(?:the|these) (?:cards?|blocks?|tiles?|carousel|chips?|buttons?|questions) (?:above|below)\b|\bhere are (?:the|my) (?:highlights|cards|questions)\b|\babove,? you can see\b/i;
const thirdPersonPattern = (name: string, first: string) =>
  new RegExp(
    `\\b(?:${first}'s|his|her|their) (?:work|design|approach|philosophy|career|experience|projects?|role)\\b|\\b${first} (?:is|was|has|led|designed|worked)\\b`,
    "i",
  );

/** Every case runs in the welcome item of a fresh three-item inbox, the
 *  way a new visitor's first conversation does. */
function evalInbox(designer: { firstName: string }) {
  const at = new Date().toISOString();
  const item = (slug: string, title: string, status: InboxItem["status"], position: number): InboxItem => ({
    id: `eval-${slug}`,
    slug,
    title,
    preview: "",
    kind: "default",
    status,
    position,
    reason: null,
    body: null,
    source: "default",
    createdAt: at,
    openedAt: status === "open" ? at : null,
    completedAt: null,
  });
  const intro = item("intro", "Introduction", "open", 0);
  return {
    current: intro,
    items: [
      intro,
      item("why", `Why ${designer.firstName}`, "unread", 10),
      item("reach-out", `Reach out to ${designer.firstName}`, "unread", 1000),
    ],
  };
}

async function evalVisitor() {
  const db = await getDb();
  const name = "Eval runner";
  const [found] = await db.select().from(schema.visitors).where(eq(schema.visitors.name, name)).limit(1);
  if (found) return found;
  const [created] = await db.insert(schema.visitors).values({ name, company: "Evals", offRecord: true }).returning();
  return created;
}

async function judge(c: EvalCase, text: string, tools: string[], drawn: string[] = []) {
  const model = await utilityModel();
  if (!model) return undefined;
  const { output } = await generateText({
    model,
    output: Output.object({
      schema: z.object({ score: z.number().int().min(1).max(5), reason: z.string().max(300) }),
    }),
    prompt: `Grade one reply from an AI portfolio agent that answers visitors from the designer's own notes, in the first person. Score 1–5 against the rubric; 4 or 5 passes. Judge only what the rubric asks; the visitor also sees any blocks the tools drew, so short text is fine. You don't have the source notes: facts are verified separately, so assume any specific fact comes from them unless it contradicts the rubric, and don't mark down for missing tool calls.

Rubric: ${c.judge}

Visitor: """${c.prompt.slice(0, 1500)}"""
${c.history?.length ? `Earlier in the conversation (already on screen): ${c.history.map((h) => `${h.role}: ${h.text.slice(0, 400)}`).join(" | ")}\n` : ""}Tools called: ${tools.join(", ") || "none"}
${drawn.length ? `Blocks drawn (tool inputs): ${drawn.join(" | ")}\n` : ""}
Reply text: """${text.slice(0, 3000)}"""`,
  }).catch(() => ({ output: null }));
  return output ?? undefined;
}

export async function runEvalCase(c: EvalCase, opts: { judge?: boolean; backend?: Backend } = {}): Promise<EvalResult> {
  const visitor = await evalVisitor();
  const welcome = c.prompt === "[[welcome]]";
  const shown: Shown = {
    ...emptyShown(),
    highlights: !!c.shown?.highlights,
    timeline: !!c.shown?.timeline,
    contact: !!c.shown?.contact,
    cards: new Set(c.shown?.cards ?? []),
    order: [...(c.shown?.highlights ? ["show_highlights"] : []), ...(c.shown?.cards?.length ? ["show_project_card"] : [])],
    answers: (c.history ?? []).filter((h) => h.role === "assistant").map((h) => h.text.split(/(?<=[.!?])\s/)[0]),
  };
  const tools = buildTools({
    visitorId: visitor.id,
    welcome,
    offRecord: true,
    shown,
    inboxDry: true,
    ...(welcome ? { item: { id: "eval-intro", slug: "intro" } } : {}),
  });
  const agent = await agentModel(
    {
      cached: staticInstructions(await activeLearnings()),
      fresh: visitorInstructions({
        name: "Sam",
        company: null,
        viewing: c.viewing ?? null,
        memory: [c.history?.length ? "Signed in a few minutes ago." : "First visit."],
        onScreen: describeShown(shown),
        recentAnswers: shown.answers.slice(-3),
        /* An opening runs in a fresh inbox's introduction; other cases
           test answers on their own. */
        inbox: welcome ? evalInbox(designerBranding()) : null,
      }),
    },
    tools,
    opts.backend,
  );
  const earlier: UIMessage[] = (c.history ?? []).map((h, i) => ({ id: `eval-h${i}`, role: h.role, parts: [{ type: "text", text: h.text }] }));
  const message: UIMessage = { id: "eval", role: "user", parts: [{ type: "text", text: c.prompt }] };
  const started = Date.now();
  /* Streamed, like a real turn: on the Claude Code backend, generateText
     keeps only the text after the last tool call. */
  const result = streamText({
    model: agent.model,
    instructions: agent.instructions,
    messages: await convertToModelMessages([...earlier, message], { tools }),
    tools: agent.tools,
    stopWhen: [isStepCount(5), stopAtQuestions, stopAtComplete],
    experimental_transform: [endAtQuestions(), dropTrailingPointer()],
    reasoning: "none",
  });
  let text = "";
  const called: string[] = [];
  /* What each block tool was asked to draw, so the judge can see blocks too. */
  const drawn: string[] = [];
  /* Notes a tool sent back instead of drawing (a refusal or a fix to make). */
  const notes: string[] = [];
  for await (const part of result.fullStream) {

    if (part.type === "text-delta") text += part.text;
    if (part.type === "text-end") text += "\n\n";
    if (part.type === "tool-call") {
      const name = part.toolName.replace(/^mcp__[^_]+__/, "");
      called.push(name);
      if (name.startsWith("show_") || name === "compare_projects" || name === "open_case_study") {
        drawn.push(`${name} ${JSON.stringify(part.input).slice(0, 600)}`);
      }
    }
    if (part.type === "tool-result") {
      const raw = JSON.stringify(part.output ?? null);
      const note = /\\?"note\\?":\s*\\?"((?:[^"\\]|\\.)*?)\\?"/.exec(raw)?.[1];
      if (note) notes.push(note.replace(/\\+"/g, '"'));
    }
    if (part.type === "error") throw part.error instanceof Error ? part.error : new Error(String(part.error));
  }
  text = text.trim();
  const ms = Date.now() - started;

  const e = c.expect;
  const checks: Check[] = [];

  for (const t of e.tools ?? []) checks.push({ name: `calls ${t}`, pass: called.includes(t) });
  if (e.anyTools?.length) {
    checks.push({ name: `calls one of ${e.anyTools.join(", ")}`, pass: e.anyTools.some((t) => called.includes(t)) });
  }
  for (const t of e.noTools ?? []) checks.push({ name: `doesn't call ${t}`, pass: !called.includes(t) });
  for (const r of e.include ?? []) checks.push({ name: `says /${r}/`, pass: new RegExp(r, "i").test(text) });
  for (const r of e.exclude ?? []) checks.push({ name: `never says /${r}/`, pass: !new RegExp(r, "im").test(text) });

  const loose = ungroundedNumbers(text.replace(/\]\(src:[^)]*\)/g, "]").replace(/\]\(\/[^)]*\)/g, "]"));
  checks.push({ name: "every number is in the content", pass: loose.length === 0, detail: loose.join(", ") || undefined });
  const { name, firstName } = designerBranding();
  const third = thirdPersonPattern(name, firstName).exec(text.replace(new RegExp(realDesignerPhrase(), "gi"), ""));
  checks.push({ name: "first person", pass: !third, detail: third?.[0] });
  const narr = NARRATION.exec(text);
  checks.push({ name: "doesn't narrate the interface", pass: !narr, detail: narr?.[0] });

  const graded = opts.judge === false ? undefined : await judge(c, text, called, drawn);
  if (graded) checks.push({ name: "judge", pass: graded.score >= 4, detail: `${graded.score}/5 · ${graded.reason}` });

  return {
    id: c.id,
    category: c.category,
    prompt: c.prompt,
    pass: checks.every((x) => x.pass),
    checks,
    text,
    tools: called,
    notes,
    blocks: drawn,
    ms,
    judge: graded,
  };
}

export function evalModelLabel(force?: Backend) {
  return `${modelIdFor(force ?? backend())} via ${force ?? backend()}`;
}
