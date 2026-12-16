import {
  convertToModelMessages,
  createIdGenerator,
  createUIMessageStream,
  createUIMessageStreamResponse,
  isStepCount,
  smoothStream,
  streamText,
  toUIMessageStream,
  validateUIMessages,
  type UIMessage,
} from "ai";
import { after } from "next/server";
import { z } from "zod";

import { getSession, getVisitor } from "@/lib/auth/session";
import { categorizeQuestion } from "@/lib/agent/insights";
import { activeLearnings } from "@/lib/agent/learnings";
import { checkChatLimits, recordChatMessage, recordLimited } from "@/lib/agent/limits";
import { explainChatFailure, modelIdFor } from "@/lib/agent/chat-backend";
import { steerMessage } from "@/lib/agent/forward";
import { agentModel } from "@/lib/agent/model";
import { staticInstructions, visitorInstructions } from "@/lib/agent/system-prompt";
import { buildTools } from "@/lib/agent/tools";
import type { Teaser } from "@/lib/agent/invite-teaser";
import { describeShown, shownIn } from "@/lib/agent/shown";
import { dropTrailingPointer, endAtQuestions, ensureReplyText, stopAtComplete, stopAtQuestions } from "@/lib/agent/turn-end";
import { replyFallback, sanitizeAssistantMessage } from "@/lib/agent/visible-reply";
import { visitorMemory } from "@/lib/agent/visitor-context";
import { loadMessages, loadVisitorMessages, plainText, saveMessages } from "@/lib/chat-store";
import { ensureInbox, getItem, INTRO, openItem, threadForItem } from "@/lib/inbox";
import { getInvite } from "@/lib/invites";
import { initializePlanProgress } from "@/lib/plan";
import { hasSubstance } from "@/lib/research/package";
import { researchFor } from "@/lib/research/store";
import { openDemoChatNotice } from "@/lib/open-demo-chat";
import { requestIpHash } from "@/lib/request-ip";
import { touch } from "@/lib/visitors";
import { getDb, schema } from "@/lib/db";

export const maxDuration = 60;

function modelLabel(which: string) {
  if (which === "scripted") return "scripted stand-in";
  return modelIdFor(which);
}

/** Claude Code replays earlier tool calls into its prompt as literal
 *  "[Tool call: …]" lines, which the model then imitates instead of calling
 *  tools. On that backend, history goes in as prose only. */
function proseOnly(messages: UIMessage[]): UIMessage[] {
  return messages.map((m) => ({ ...m, parts: m.parts.filter((p) => p.type === "text") }));
}

/** The hidden first message the client sends when a visitor arrives (see the
 *  "Welcoming a visitor" brief in the system prompt). */
const WELCOME = "[[welcome]]";

/* The client sends only its newest message; history comes from the database,
   so the conversation the model sees is the one we stored, not one the
   browser could edit. */
const body = z.object({
  message: z.object({ id: z.string().min(1).max(100), role: z.literal("user"), parts: z.array(z.unknown()) }),
  viewing: z.object({ path: z.string().max(512), label: z.string().max(160) }).nullish(),
  /** The inbox item this conversation belongs to; the welcome item when
   *  absent. Checked against the visitor's own items. */
  itemId: z.uuid().nullish(),
});

export async function POST(request: Request) {
  const [visitor, session] = await Promise.all([getVisitor(), getSession()]);
  if (!visitor || !session) return new Response("Unauthorized", { status: 401 });
  if (visitor.blockedAt) return new Response("This portfolio isn't available right now.", { status: 403 });

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Bad request" }, { status: 400 });
  const { message, viewing, itemId } = parsed.data;

  /* Limits before any model call. The reply is plain text the client shows. */
  const ipHash = await requestIpHash();
  const text = plainText(message as UIMessage);
  /* The hidden opening turn: only ever the first message of a thread. */
  const welcome = text === WELCOME;
  const limit = await checkChatLimits({ visitorId: visitor.id, ipHash, text });
  if (!limit.ok) {
    await recordLimited({ visitorId: visitor.id, sessionId: session.sid, ipHash, reason: limit.reason });
    return new Response(limit.message, { status: 429, headers: { "content-type": "text/plain" } });
  }
  await Promise.all([
    recordChatMessage({ visitorId: visitor.id, sessionId: session.sid, ipHash, path: viewing?.path }),
    touch(visitor.id, session.sid),
  ]);

  const invite = visitor.inviteId ? await getInvite(visitor.inviteId) : null;
  /* The research package about them, if any (otherwise the default experience). */
  const research = invite ? await researchFor(invite).catch(() => null) : null;
  const teaserAsk = (invite?.teaser as Teaser | null)?.teaser.ask ?? null;
  /* Their inbox item and its own thread: never another visitor's. */
  const inbox = await ensureInbox(visitor);
  const target = itemId
    ? await getItem(visitor.id, itemId)
    : (inbox.items.find((i) => i.slug === INTRO) ?? inbox.items[0] ?? null);
  if (!target) return Response.json({ error: "Not found" }, { status: 404 });
  const opened = await openItem(visitor.id, target.id);
  const item = opened?.item ?? target;
  const thread = await threadForItem(visitor.id, item.id);
  /* Welcome markers only ever lead the thread; drop any stray ones (a
     welcome that failed before the agent replied) and don't re-welcome a
     thread the agent has already spoken in. */
  const isWelcome = (m: UIMessage) => m.role === "user" && plainText(m) === WELCOME;
  /* "Spoken" means the agent actually said something: a welcome interrupted
     by a refresh can leave an empty assistant message behind. */
  const spoken = (await loadMessages(thread.id)).some((m) => m.role === "assistant" && plainText(m).length > 0);
  if (welcome && spoken) return new Response(null, { status: 204 });
  const history = (await loadMessages(thread.id)).filter((m) => !isWelcome(m));
  /* What earlier turns already showed, so this one builds on it. */
  /* What they've seen anywhere (every item's conversation), but the answers
     to avoid repeating are this conversation's. */
  const shown = { ...shownIn(await loadVisitorMessages(visitor.id)), answers: shownIn(history).answers };
  const tools = buildTools({
    visitorId: visitor.id,
    welcome,
    offRecord: visitor.offRecord,
    shown,
    fit: hasSubstance(research),
    item: { id: item.id, slug: item.slug },
    visitor: { name: visitor.name, company: invite?.company ?? visitor.company ?? null },
    ipHash,
  });

  let messages: UIMessage[];
  try {
    messages = await validateUIMessages({ messages: [...history, message as UIMessage], tools });
  } catch (err) {
    /* Stored history from an older tool schema: keep the new message, drop
       what no longer validates rather than failing the turn. */
    console.warn("[chat] history failed validation; continuing without it", err);
    messages = await validateUIMessages({ messages: [message as UIMessage], tools });
  }

  const userMessage = messages.at(-1)!;
  const notice = openDemoChatNotice();
  if (notice) {
    const reply: UIMessage = {
      id: createIdGenerator({ prefix: "msg", size: 16 })(),
      role: "assistant",
      parts: [{ type: "text", text: notice }],
    };
    await saveMessages(thread.id, [userMessage, reply], viewing?.label ?? null);
    const stream = createUIMessageStream({
      execute({ writer }) {
        writer.write({ type: "start", messageId: reply.id });
        writer.write({ type: "text-start", id: "notice" });
        writer.write({ type: "text-delta", id: "notice", delta: notice });
        writer.write({ type: "text-end", id: "notice" });
        writer.write({ type: "finish" });
      },
    });
    return createUIMessageStreamResponse({ stream });
  }
  await saveMessages(thread.id, [userMessage], viewing?.label ?? null);

  const [memory, learnings] = await Promise.all([
    visitorMemory(visitor.id, { offRecord: visitor.offRecord }),
    activeLearnings(),
  ]);
  
  const planProgress = initializePlanProgress(research);
  const fallback = replyFallback(welcome ? "" : text);
  
  const agent = await agentModel(
    {
      cached: staticInstructions(learnings),
      fresh: visitorInstructions({
        name: visitor.name,
        company: visitor.company,
        viewing: viewing ?? null,
        memory,
        invite: invite ? { note: invite.note, role: invite.role, teaserAsk } : null,
        agentInstructions: research?.agentInstructions ?? null,
        plan: planProgress,
        research,
        inbox: { current: item, items: opened?.items ?? inbox.items },
        onScreen: describeShown(shown),
        recentAnswers: shown.answers.slice(-3),
      }),
    },
    tools,
  );
  const startedAt = Date.now();
  const memoryLines = memory.length;
  const result = streamText({
    model: agent.model,
    instructions: agent.instructions,
    /* With the tools, so each one's toModelOutput sends the model a short
       note of what it showed instead of the whole block payload again. */
    messages: await convertToModelMessages(agent.backend === "claude-code" ? proseOnly(messages) : messages, { tools }),
    tools: agent.tools,
    stopWhen: [isStepCount(5), stopAtQuestions, stopAtComplete],
    /* Nothing after the closing chips, then even pacing: words arrive
       steadily instead of in bursts. */
    experimental_transform: [ensureReplyText(fallback), endAtQuestions(), dropTrailingPointer(), smoothStream({ delayInMs: 12, chunking: "word" })],
    /* Don't spend the turn in a reasoning channel. Visitors only see text. */
    reasoning: "none",
  });

  /* Categorize the question once the answer is complete, after the response
     has gone out (see lib/agent/insights). */
  let answered: (answer: string) => void = () => {};
  const answer = new Promise<string>((resolve) => (answered = resolve));
  after(async () => {
    if (welcome) return;
    await categorizeQuestion({
      messageId: userMessage.id,
      visitorId: visitor.id,
      question: text,
      /* A stopped stream may never end; give up before the function does. */
      answer: await Promise.race([answer, new Promise<string>((r) => setTimeout(() => r(""), 55_000))]),
      viewing: viewing?.label ?? null,
    });
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      tools,
      originalMessages: messages,
      sendReasoning: false,
      generateMessageId: createIdGenerator({ prefix: "msg", size: 16 }),
      /* The receipt: who answered and what it cost, attached to the message
         so "How I answered" can show it (components/chat/receipt). */
      messageMetadata: ({ part }) => {
        if (part.type === "start") {
          return { backend: agent.backend, model: modelLabel(agent.backend), memoryLines };
        }
        if (part.type === "finish") {
          const u = part.totalUsage;
          return {
            backend: agent.backend,
            model: modelLabel(agent.backend),
            memoryLines,
            latencyMs: Date.now() - startedAt,
            inputTokens: u?.inputTokens ?? null,
            outputTokens: u?.outputTokens ?? null,
            cacheReadTokens: u?.inputTokenDetails?.cacheReadTokens ?? null,
          };
        }
        return undefined;
      },
      onEnd: async ({ responseMessage }) => {
        const stepAt = Math.max(
          0,
          planProgress.steps.findIndex((step) => step.id === planProgress.currentStep?.id),
        );
        const saved = steerMessage(
          sanitizeAssistantMessage(responseMessage, fallback),
          planProgress.steps,
          stepAt,
          welcome ? "" : text,
        );
        await saveMessages(thread.id, [saved]);
        const meta = (responseMessage.metadata ?? {}) as Record<string, number | string | null>;
        const db = await getDb();
        await db.insert(schema.agentRuns).values({
          messageId: responseMessage.id,
          visitorId: visitor.id,
          backend: agent.backend,
          model: modelLabel(agent.backend),
          inputTokens: typeof meta.inputTokens === "number" ? meta.inputTokens : null,
          outputTokens: typeof meta.outputTokens === "number" ? meta.outputTokens : null,
          cacheReadTokens: typeof meta.cacheReadTokens === "number" ? meta.cacheReadTokens : null,
          latencyMs: typeof meta.latencyMs === "number" ? meta.latencyMs : Date.now() - startedAt,
          tools: saved.parts.flatMap((p) =>
            p.type.startsWith("tool-") || p.type === "dynamic-tool"
              ? [("toolName" in p ? (p.toolName as string) : p.type.slice(5)).replace(/^mcp__[^_]+__/, "")]
              : [],
          ),
        });
        answered(plainText(saved));
      },
      onError: (error) => {
        console.error("[chat]", error);
        answered("");
        return explainChatFailure(error);
      },
    }),
  });
}
