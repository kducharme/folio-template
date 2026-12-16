import "server-only";

import { and, desc, eq, gt, sql } from "drizzle-orm";

import type { Block } from "@/components/blocks/schema";
import { composeView } from "@/lib/agent/compose-view";
import { getDb, schema } from "@/lib/db";

/* A visitor's composed views of a project, saved as their own tabs. */

export type SavedView = { id: string; title: string; prompt: string; blocks: Block[] };

export const VIEWS_PER_DAY = 12;

export async function listViews(visitorId: string, project: string): Promise<SavedView[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(schema.caseViews)
    .where(and(eq(schema.caseViews.visitorId, visitorId), eq(schema.caseViews.project, project)))
    .orderBy(schema.caseViews.createdAt);
  return rows.map((r) => ({ id: r.id, title: r.title, prompt: r.prompt, blocks: r.blocks as Block[] }));
}

export async function createView(visitorId: string, project: string, prompt: string, ipHash: string | null = null) {
  const db = await getDb();
  const since = new Date(Date.now() - 86_400_000);
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.caseViews)
    .where(and(eq(schema.caseViews.visitorId, visitorId), gt(schema.caseViews.createdAt, since)));
  if (Number(n) >= VIEWS_PER_DAY) return { error: "That's the limit on new views for today." } as const;
  if (ipHash) {
    const [{ n: fromNetwork }] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.events)
      .where(and(eq(schema.events.type, "view_composed"), sql`${schema.events.data}->>'ipHash' = ${ipHash}`, gt(schema.events.createdAt, since)));
    if (Number(fromNetwork) >= VIEWS_PER_DAY) return { error: "That's the limit on new views for today." } as const;
  }
  const view = await composeView(project, prompt);
  const [row] = await db
    .insert(schema.caseViews)
    .values({ visitorId, project, prompt, title: view.title, blocks: view.blocks })
    .returning({ id: schema.caseViews.id });
  await db.insert(schema.events).values({ visitorId, type: "view_composed", data: { project, prompt, title: view.title, ipHash } });
  return { view: { id: row.id, title: view.title, prompt, blocks: view.blocks } satisfies SavedView } as const;
}

export async function deleteView(visitorId: string, id: string) {
  const db = await getDb();
  await db.delete(schema.caseViews).where(and(eq(schema.caseViews.id, id), eq(schema.caseViews.visitorId, visitorId)));
}

export async function latestView(visitorId: string) {
  const db = await getDb();
  const [r] = await db.select().from(schema.caseViews).where(eq(schema.caseViews.visitorId, visitorId)).orderBy(desc(schema.caseViews.createdAt)).limit(1);
  return r ?? null;
}
