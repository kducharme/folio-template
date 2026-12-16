import "server-only";

import { asc, desc, eq, sql } from "drizzle-orm";
import type { UIMessage } from "ai";

import { getDb, schema } from "@/lib/db";

/* One continuous thread per visitor: the latest one, created on first use.
   Messages are stored as the chat client's UI messages (parts and all), keyed
   by the client's message id, so saving the same message twice is an update. */

export async function getOrCreateThread(visitorId: string) {
  const db = await getDb();
  const [existing] = await db
    .select()
    .from(schema.chatThreads)
    .where(eq(schema.chatThreads.visitorId, visitorId))
    .orderBy(desc(schema.chatThreads.updatedAt))
    .limit(1);
  if (existing) return existing;
  const [created] = await db.insert(schema.chatThreads).values({ visitorId }).returning();
  return created;
}

export async function findThread(visitorId: string) {
  const db = await getDb();
  const [thread] = await db
    .select()
    .from(schema.chatThreads)
    .where(eq(schema.chatThreads.visitorId, visitorId))
    .orderBy(desc(schema.chatThreads.updatedAt))
    .limit(1);
  return thread ?? null;
}

export async function loadMessages(threadId: string): Promise<UIMessage[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(schema.chatMessages)
    .where(eq(schema.chatMessages.threadId, threadId))
    .orderBy(asc(schema.chatMessages.createdAt));
  return rows.map((r) => ({
    id: r.id,
    role: r.role as UIMessage["role"],
    parts: r.parts as UIMessage["parts"],
    ...(r.metadata ? { metadata: r.metadata } : {}),
  }));
}

/** Every message a visitor has, across all their conversations (one per
 *  inbox item), oldest first: what they've already seen anywhere. */
export async function loadVisitorMessages(visitorId: string): Promise<UIMessage[]> {
  const db = await getDb();
  const rows = await db
    .select({ id: schema.chatMessages.id, role: schema.chatMessages.role, parts: schema.chatMessages.parts })
    .from(schema.chatMessages)
    .innerJoin(schema.chatThreads, eq(schema.chatThreads.id, schema.chatMessages.threadId))
    .where(eq(schema.chatThreads.visitorId, visitorId))
    .orderBy(asc(schema.chatMessages.createdAt));
  return rows.map((r) => ({ id: r.id, role: r.role as UIMessage["role"], parts: r.parts as UIMessage["parts"] }));
}

export function plainText(message: UIMessage) {
  return message.parts
    .map((p) => (p.type === "text" ? p.text : ""))
    .join("")
    .trim();
}

export async function saveMessages(
  threadId: string,
  messages: UIMessage[],
  viewing?: string | null,
) {
  if (!messages.length) return;
  const db = await getDb();
  /* Created-at spaced by a millisecond each so a batch keeps its order. */
  const base = Date.now();
  for (const [i, m] of messages.entries()) {
    await db
      .insert(schema.chatMessages)
      .values({
        id: m.id,
        threadId,
        role: m.role,
        content: plainText(m),
        parts: m.parts,
        viewing: m.role === "user" ? (viewing ?? null) : null,
        metadata: (m.metadata as Record<string, unknown> | undefined) ?? null,
        createdAt: new Date(base + i),
      })
      .onConflictDoUpdate({
        target: schema.chatMessages.id,
        set: { content: plainText(m), parts: m.parts, metadata: (m.metadata as Record<string, unknown> | undefined) ?? null },
      });
  }
  await db
    .update(schema.chatThreads)
    .set({ updatedAt: sql`now()` })
    .where(eq(schema.chatThreads.id, threadId));
}
