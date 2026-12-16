import "server-only";

import { and, desc, eq, sql } from "drizzle-orm";

import { siteCompanies } from "@/lib/content";
import { getDb, schema } from "@/lib/db";
import { labelForPath } from "@/lib/paths";

/* What the agent knows about this visitor beyond the current message: where
   they've spent time, what it chose to remember about them, and what they've
   asked before. Rendered as plain lines into the instructions' <visitor>. */

const minutes = (ms: number) => (ms < 60_000 ? `${Math.max(1, Math.round(ms / 1000))}s` : `${Math.round(ms / 60_000)} min`);

export async function visitorMemory(visitorId: string, opts: { offRecord?: boolean } = {}): Promise<string[]> {
  const db = await getDb();
  const companies = siteCompanies();

  const [pages, memories, asked, visits] = await Promise.all([
    db
      .select({
        path: schema.pageViews.path,
        ms: sql<number>`coalesce(sum(${schema.pageViews.durationMs}), 0)::int`,
        last: sql<string>`max(${schema.pageViews.enteredAt})`,
      })
      .from(schema.pageViews)
      .where(and(eq(schema.pageViews.visitorId, visitorId), sql`${schema.pageViews.path} <> '/'`))
      .groupBy(schema.pageViews.path)
      .orderBy(desc(sql`max(${schema.pageViews.enteredAt})`))
      .limit(8),
    db
      .select({ kind: schema.memories.kind, note: schema.memories.note })
      .from(schema.memories)
      .where(eq(schema.memories.visitorId, visitorId))
      .orderBy(desc(schema.memories.createdAt))
      .limit(12),
    db
      .select({ question: schema.chatInsights.question, answered: schema.chatInsights.answered })
      .from(schema.chatInsights)
      .where(eq(schema.chatInsights.visitorId, visitorId))
      .orderBy(desc(schema.chatInsights.createdAt))
      .limit(6),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.sessions)
      .where(eq(schema.sessions.visitorId, visitorId)),
  ]);

  const lines: string[] = [];
  if (opts.offRecord) {
    /* Off the record: only what's needed to answer well right now. */
    lines.push("The visitor turned memory off. Don't call remember, and don't bring up anything from earlier visits.");
    return lines;
  }
  const sessions = Number(visits[0]?.n ?? 1);
  lines.push(sessions > 1 ? `Returning visitor (${sessions} sign-ins).` : "First visit.");
  const viewed = pages
    .map((p) => ({ label: labelForPath(p.path, companies), ms: Number(p.ms) }))
    .filter((p) => p.label);
  if (viewed.length) {
    lines.push(`Pages viewed (most recent first, time spent): ${viewed.map((p) => `${p.label} (${minutes(p.ms)})`).join("; ")}`);
  }
  if (memories.length) {
    lines.push(`You remembered: ${memories.map((m) => `[${m.kind}] ${m.note}`).join(" | ")}`);
  }
  if (asked.length) {
    lines.push(
      `Recent questions: ${asked
        .map((a) => `"${a.question.slice(0, 120)}"${a.answered ? "" : " (you didn't have an answer)"}`)
        .join("; ")}`,
    );
  }
  return lines;
}
