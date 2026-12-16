import "server-only";

import {
  convertToModelMessages,
  createIdGenerator,
  isStepCount,
  isToolUIPart,
  readUIMessageStream,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import { eq } from "drizzle-orm";

import { loadMessages, saveMessages } from "@/lib/chat-store";
import { getDb, schema } from "@/lib/db";
import type { Invite } from "@/lib/db/schema";
import { ensureInbox, INTRO, isWhy, plannedItems, threadForItem, type InboxItem } from "@/lib/inbox";
import { getInvite } from "@/lib/invites";
import { initializePlanProgress } from "@/lib/plan";
import { hasSubstance } from "@/lib/research/package";
import { researchFor } from "@/lib/research/store";

import type { Teaser } from "./invite-teaser";
import { activeLearnings } from "./learnings";
import { modelIdFor } from "./chat-backend";
import { steerMessage } from "./forward";
import { NO_TEXT_FALLBACK, replyWasOnlyLeak, sanitizeAssistantMessage } from "./visible-reply";
import { agentModel } from "./model";
import { staticInstructions, visitorInstructions } from "./system-prompt";
import { buildTools } from "./tools";
import { dropTrailingPointer, endAtQuestions, ensureReplyText, stopAtComplete, stopAtQuestions } from "./turn-end";

/* ── The prepared welcome ─────────────────────────────────────────────────────
   For someone the designer invited about a role, the opening of their "Why the designer, for
   <company>" inbox item (the short case, the project cards with a note per
   project) is written ahead of time, as soon as the research package about them arrives:
   the same agent, instructions and tools as a live opening, run for this
   person, and stored on the invite. At sign-in it's put straight into that
   item's thread, so it's ready the moment they open it. Without research
   there's nothing to prepare: the item opens live as usual.
   ─────────────────────────────────────────────────────────────────────────── */

const WELCOME = "[[welcome]]";
const POINTING = /\b(?:below|above|on screen|on the right|on the left)\b/i;

export type PreparedWelcome = { messages: UIMessage[] };

/** Writes and stores the welcome for an invite. Null when there's no
 *  research to prepare from, or the run didn't produce a real turn. */
export async function prepareWelcome(inviteId: string): Promise<PreparedWelcome | null> {
  const invite = await getInvite(inviteId);
  if (!invite || invite.revokedAt) return null;
  const research = await researchFor(invite);
  if (!hasSubstance(research)) return null;

  const teaserAsk = (invite.teaser as Teaser | null)?.teaser.ask ?? null;
  const plan = initializePlanProgress(research);
  const stepAt = Math.max(
    0,
    plan.steps.findIndex((step) => step.id === plan.currentStep?.id),
  );
  /* Their inbox as it's written for them, as if they'd read the introduction
     and opened "Why the designer, for <company>". */
  const now = new Date().toISOString();
  const items: InboxItem[] = plannedItems({ name: invite.name, company: invite.company }, invite, research).map((p) => ({
    id: `prepared-${p.slug}`,
    slug: p.slug,
    title: p.title,
    preview: p.preview,
    kind: "default",
    status: p.slug === INTRO || isWhy(p.slug) ? "open" : "unread",
    position: p.position ?? 0,
    reason: null,
    body: p.body ?? null,
    source: (p.source ?? "default") as InboxItem["source"],
    createdAt: now,
    openedAt: null,
    completedAt: null,
  }));
  const why = items.find((i) => isWhy(i.slug));
  if (!why) return null;
  const tools = buildTools({ visitorId: `prepared:${invite.id}`, welcome: true, offRecord: true, fit: true });
  const agent = await agentModel(
    {
      cached: staticInstructions(await activeLearnings()),
      fresh: visitorInstructions({
        name: invite.name,
        company: invite.company,
        viewing: null,
        memory: ["First visit."],
        invite: { note: invite.note, role: invite.role, teaserAsk },
        research,
        plan,
        inbox: { current: why, items },
      }),
    },
    tools,
  );
  const opening: UIMessage = { id: "welcome", role: "user", parts: [{ type: "text", text: WELCOME }] };
  const result = streamText({
    model: agent.model,
    instructions: agent.instructions,
    messages: await convertToModelMessages([opening], { tools }),
    tools: agent.tools,
    stopWhen: [isStepCount(5), stopAtQuestions, stopAtComplete],
    experimental_transform: [ensureReplyText(NO_TEXT_FALLBACK), endAtQuestions(), dropTrailingPointer()],
    reasoning: "none",
  });

  let reply: UIMessage | undefined;
  const stream = toUIMessageStream({
    stream: result.stream,
    tools,
    sendReasoning: false,
    generateMessageId: createIdGenerator({ prefix: "msg", size: 16 }),
    messageMetadata: ({ part }) =>
      part.type === "finish" ? { backend: agent.backend, model: modelIdFor(agent.backend), prepared: true } : undefined,
  });
  for await (const message of readUIMessageStream({ stream })) reply = message;
  if (!reply || replyWasOnlyLeak(reply.parts)) return null;
  reply = sanitizeAssistantMessage(reply);
  const said = reply.parts.some((p) => p.type === "text" && p.text.trim());
  if (!said) return null;
  /* It's read before anyone sees it, so a sentence that points at the
     screen ("the map below shows…") is taken out rather than kept. */
  reply = {
    ...reply,
    parts: reply.parts.map((p) =>
      p.type === "text"
        ? { ...p, text: p.text.split(/(?<=[.!?])\s+/).filter((sentence) => !POINTING.test(sentence)).join(" ") }
        : p,
    ),
  };
  reply = steerMessage(reply, plan.steps, stepAt);

  const prepared: PreparedWelcome = { messages: [opening, reply] };
  const db = await getDb();
  await db.update(schema.invites).set({ preparedWelcome: prepared, preparedAt: new Date() }).where(eq(schema.invites.id, invite.id));
  return prepared;
}

/** At sign-in: a visitor with a prepared opening gets it in their company
 *  item's thread (fresh message ids, so every visitor's copy is their own).
 *  A conversation that's already started is never touched. */
export async function seedPreparedWelcome(
  visitor: { id: string; name: string; company: string | null; inviteId: string | null },
  invite: Pick<Invite, "id" | "preparedWelcome" | "research"> | null,
) {
  const prepared = invite?.preparedWelcome as PreparedWelcome | null | undefined;
  if (!invite || !prepared?.messages?.length) return;
  const { items } = await ensureInbox(visitor);
  const why = items.find((i) => isWhy(i.slug));
  if (!why) return;
  const thread = await threadForItem(visitor.id, why.id);
  if ((await loadMessages(thread.id)).length) return;
  /* An opening prepared before chips were guaranteed still ends on a passive
     question. Repair it as it is copied, so a new visitor doesn't see that. */
  const research = await researchFor(invite).catch(() => null);
  const plan = initializePlanProgress(research);
  const stepAt = Math.max(
    0,
    plan.steps.findIndex((step) => step.id === plan.currentStep?.id),
  );
  await saveMessages(
    thread.id,
    prepared.messages.map((m) => steerMessage({ ...m, id: `msg-pw-${crypto.randomUUID()}` }, plan.steps, stepAt)),
  );
}

/** For the designer's review: the prepared turn as text, and each block it draws
 *  with what the agent asked for (the project cards and their notes). */
export function describePrepared(prepared: PreparedWelcome | null | undefined) {
  const reply = prepared?.messages.at(-1);
  if (!reply) return null;
  return {
    text: reply.parts
      .map((p) => (p.type === "text" ? p.text.trim() : ""))
      .filter(Boolean)
      .join("\n\n"),
    blocks: reply.parts.flatMap((p) => {
      if (!isToolUIPart(p)) return [];
      const tool = (p.type === "dynamic-tool" ? (p as { toolName: string }).toolName : p.type.slice(5)).replace(/^mcp__[^_]+__/, "");
      return [{ tool, input: p.input }];
    }),
  };
}
