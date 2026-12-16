import { eq } from "drizzle-orm";

import { getSession } from "@/lib/auth/session";
import { getDb, schema } from "@/lib/db";

/** Starts the visitor's conversation over: their thread (and with it every
 *  message and question insight), and what the agent remembered about them.
 *  Page views and events stay, so the history in /admin is intact. */
export async function POST() {
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });
  const db = await getDb();
  const threads = await db
    .select({ id: schema.chatThreads.id })
    .from(schema.chatThreads)
    .where(eq(schema.chatThreads.visitorId, session.vid));
  for (const t of threads) {
    await db.delete(schema.chatMessages).where(eq(schema.chatMessages.threadId, t.id));
  }
  await db.delete(schema.chatInsights).where(eq(schema.chatInsights.visitorId, session.vid));
  await db.delete(schema.chatThreads).where(eq(schema.chatThreads.visitorId, session.vid));
  await db.delete(schema.memories).where(eq(schema.memories.visitorId, session.vid));
  await db.insert(schema.events).values({ visitorId: session.vid, sessionId: session.sid, type: "chat_reset" });
  return new Response(null, { status: 204 });
}
