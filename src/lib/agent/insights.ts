import "server-only";

import { generateText, Output } from "ai";
import { z } from "zod";

import { getDb, schema } from "@/lib/db";
import { getProjects } from "@/lib/content";

import { utilityModel } from "./model";

/* ── What people ask ──────────────────────────────────────────────────────────
   Every visitor question is categorized after its answer has streamed: what
   it was about, which projects it touched, and whether the agent actually had
   an answer. Unanswered questions are the content backlog; intents and topics
   show what people care about. Runs in the background and never blocks or
   breaks a turn.
   ─────────────────────────────────────────────────────────────────────────── */

export const INTENTS = [
  "experience",
  "project",
  "design_thinking",
  "ai_agents",
  "working_style",
  "hiring_logistics",
  "contact",
  "restyle",
  "small_talk",
  "off_topic",
  "other",
] as const;

const insight = z.object({
  intent: z.enum(INTENTS).describe("The main thing the visitor wanted"),
  topics: z.array(z.string().max(40)).max(5).describe("Short lowercase topic tags, e.g. 'onboarding', 'leadership'"),
  projects: z.array(z.string()).max(6).describe("Slugs of projects the question was about"),
  answered: z
    .boolean()
    .describe("False if the reply said the information isn't written down, deflected to contacting the designer, or couldn't answer"),
  gap: z.string().max(240).nullable().describe("When not answered: what information was missing, in one sentence"),
});

export async function categorizeQuestion(input: {
  messageId: string;
  visitorId: string;
  question: string;
  answer: string;
  viewing: string | null;
}) {
  const model = await utilityModel();
  if (!model || !input.question.trim() || !input.answer.trim()) return;
  const slugs = getProjects().map((p) => `${p.slug} (${p.company}: ${p.nav ?? p.title})`);
  try {
    const { output } = await generateText({
      model,
      output: Output.object({ schema: insight }),
      prompt: `Categorize one exchange from a designer's portfolio, where visitors ask an AI agent about their work.

Project slugs: ${slugs.join("; ")}
Visitor was viewing: ${input.viewing ?? "Home"}

Visitor asked:
"""${input.question.slice(0, 2000)}"""

The agent replied:
"""${input.answer.slice(0, 3000)}"""`,
    });
    const known = new Set(getProjects().map((p) => p.slug));
    const db = await getDb();
    await db
      .insert(schema.chatInsights)
      .values({
        messageId: input.messageId,
        visitorId: input.visitorId,
        question: input.question,
        intent: output.intent,
        topics: output.topics.map((t) => t.toLowerCase()),
        projects: output.projects.filter((p) => known.has(p)),
        answered: output.answered,
        gap: output.answered ? null : output.gap,
        viewing: input.viewing,
      })
      .onConflictDoNothing();
  } catch (err) {
    console.warn("[insights] categorizing failed", err);
  }
}
