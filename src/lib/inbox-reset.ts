import "server-only";

import { eq } from "drizzle-orm";

import { seedPreparedWelcome } from "@/lib/agent/prepared-welcome";
import { getDb, schema } from "@/lib/db";
import { ensureInbox, resetInbox } from "@/lib/inbox";

/* A visitor back to a first visit: the inbox cleared (lib/inbox resetInbox),
   the three items written again, and, for an invite whose company item's
   opening was prepared from research, that opening seeded into its thread again. */

export async function resetVisitorInbox(visitorId: string, opts: { demo?: boolean } = {}) {
  const db = await getDb();
  const [row] = await db
    .select({ visitor: schema.visitors, invite: schema.invites })
    .from(schema.visitors)
    .leftJoin(schema.invites, eq(schema.invites.id, schema.visitors.inviteId))
    .where(eq(schema.visitors.id, visitorId))
    .limit(1);
  if (!row) return null;
  await resetInbox(visitorId, { demo: opts.demo ?? !!row.invite?.demo });
  const state = await ensureInbox(row.visitor);
  await seedPreparedWelcome(row.visitor, row.invite).catch((err) => console.warn("[inbox] couldn't seed the opening", err));
  return state;
}

/** After an invite's opening is (re)prepared: every visitor of it whose
 *  company item's conversation hasn't started gets it. */
export async function seedInviteVisitors(inviteId: string) {
  const db = await getDb();
  const [invite] = await db.select().from(schema.invites).where(eq(schema.invites.id, inviteId)).limit(1);
  if (!invite) return;
  const visitors = await db.select().from(schema.visitors).where(eq(schema.visitors.inviteId, inviteId));
  for (const v of visitors) await seedPreparedWelcome(v, invite).catch(() => null);
}
