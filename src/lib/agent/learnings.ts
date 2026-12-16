import "server-only";

import { generateText, Output } from "ai";
import { and, desc, eq, gt, inArray } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "@/lib/db";

import { reasoningModel } from "./model";

/* ── What the agent learns ────────────────────────────────────────────────────
   Once a day, the questions people asked (and the ones it couldn't answer)
   are read together, and the agent proposes a few changes: something the designer
   should write down ("content"), or a way it should answer differently
   ("behavior"). Nothing changes until the designer approves a proposal in /admin. An
   approved behavior becomes a standing instruction in every conversation and
   a line in the public changelog on Agent → Memory. Proposals quote
   questions, never who asked them.
   ─────────────────────────────────────────────────────────────────────────── */

export const PROPOSAL_KINDS = ["content", "behavior"] as const;

const proposalsSchema = z.object({
  proposals: z
    .array(
      z.object({
        kind: z.enum(PROPOSAL_KINDS),
        title: z.string().max(100).describe("Short, specific: what to change"),
        body: z
          .string()
          .max(500)
          .describe(
            "content: what the designer should write and where. behavior: the instruction itself, addressed to the agent in the second person, one or two sentences",
          ),
        evidence: z.array(z.string().max(200)).min(1).max(5).describe("The questions (quoted) that show the pattern"),
      }),
    )
    .max(5),
});

export type LearningRunResult = { proposed: number; read: number } | { skipped: string };

export async function proposeLearnings(days = 7): Promise<LearningRunResult> {
  const db = await getDb();
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const [asked, gaps, existing] = await Promise.all([
    db
      .select({
        question: schema.chatInsights.question,
        intent: schema.chatInsights.intent,
        answered: schema.chatInsights.answered,
        gap: schema.chatInsights.gap,
      })
      .from(schema.chatInsights)
      .innerJoin(schema.visitors, eq(schema.visitors.id, schema.chatInsights.visitorId))
      .where(and(gt(schema.chatInsights.createdAt, since), eq(schema.visitors.offRecord, false)))
      .orderBy(desc(schema.chatInsights.createdAt))
      .limit(200),
    db
      .select({ note: schema.memories.note })
      .from(schema.memories)
      .where(and(eq(schema.memories.kind, "gap"), gt(schema.memories.createdAt, since)))
      .limit(50),
    db
      .select({ title: schema.learningProposals.title, status: schema.learningProposals.status })
      .from(schema.learningProposals)
      .where(inArray(schema.learningProposals.status, ["pending", "approved", "rejected"]))
      .orderBy(desc(schema.learningProposals.createdAt))
      .limit(60),
  ]);
  if (asked.length < 3) return { skipped: "Not enough new questions yet." };

  const model = await reasoningModel();
  if (!model) return { skipped: "No model available." };

  const run = await generateText({
    model,
    output: Output.object({ schema: proposalsSchema }),
    prompt: `You review the conversations of an AI portfolio agent, which answers recruiters and hiring managers from the designer's own notes. Propose up to five changes that would most improve it, based only on the patterns below. Prefer fewer, well-evidenced proposals; a single odd question is not a pattern. Propose "content" when the notes are missing something people keep asking for, and "behavior" when the agent should answer a kind of question differently. Never propose inventing facts, and never repeat a proposal that already exists.

Questions from the last ${days} days (intent, answered?, what was missing):
${asked.map((a) => `- "${a.question.slice(0, 200)}" [${a.intent}${a.answered ? "" : `, unanswered${a.gap ? `: ${a.gap}` : ""}`}]`).join("\n")}

Gaps the agent noted:
${gaps.map((g) => `- ${g.note}`).join("\n") || "- none"}

Existing proposals (don't repeat):
${existing.map((e) => `- ${e.title} (${e.status})`).join("\n") || "- none"}`,
  }).catch((err: unknown) => {
    console.warn("[learnings] proposing failed", err);
    return null;
  });
  if (!run) return { skipped: "The model call failed; try again." };
  const { output } = run;

  if (output.proposals.length) {
    await db.insert(schema.learningProposals).values(
      output.proposals.map((p) => ({ kind: p.kind, title: p.title, body: p.body, evidence: p.evidence })),
    );
  }
  return { proposed: output.proposals.length, read: asked.length };
}

/** Approved behaviors, as standing instructions for every conversation. */
export async function activeLearnings() {
  try {
    const db = await getDb();
    return await db
      .select({ title: schema.agentLearnings.title, instruction: schema.agentLearnings.instruction, createdAt: schema.agentLearnings.createdAt })
      .from(schema.agentLearnings)
      .where(eq(schema.agentLearnings.active, true))
      .orderBy(schema.agentLearnings.createdAt);
  } catch {
    return [];
  }
}

export async function reviewProposal(id: string, approve: boolean) {
  const db = await getDb();
  const [p] = await db
    .update(schema.learningProposals)
    .set({ status: approve ? "approved" : "rejected", reviewedAt: new Date() })
    .where(eq(schema.learningProposals.id, id))
    .returning();
  if (approve && p?.kind === "behavior") {
    await db.insert(schema.agentLearnings).values({ proposalId: p.id, title: p.title, instruction: p.body });
  }
}

export async function setLearningActive(id: string, active: boolean) {
  const db = await getDb();
  await db.update(schema.agentLearnings).set({ active }).where(eq(schema.agentLearnings.id, id));
}
