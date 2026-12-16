import "server-only";

import { eq } from "drizzle-orm";

import { getDb, schema } from "@/lib/db";

/* Who the demo account is (lib/demo), for leaving it out of reports and
   analytics, without pulling in the agent code lib/demo needs. */

export async function getDemoInvite() {
  const db = await getDb();
  const [row] = await db.select().from(schema.invites).where(eq(schema.invites.demo, true)).limit(1);
  return row ?? null;
}

/** Invite ids of the demo account (there's at most one). */
export async function demoInviteIds(): Promise<Set<string>> {
  const db = await getDb();
  const rows = await db.select({ id: schema.invites.id }).from(schema.invites).where(eq(schema.invites.demo, true));
  return new Set(rows.map((r) => r.id));
}

/** The demo's visitor ids (one per invite, in practice one). */
export async function demoVisitorIds(): Promise<Set<string>> {
  const db = await getDb();
  const rows = await db
    .select({ id: schema.visitors.id })
    .from(schema.visitors)
    .innerJoin(schema.invites, eq(schema.invites.id, schema.visitors.inviteId))
    .where(eq(schema.invites.demo, true));
  return new Set(rows.map((r) => r.id));
}
