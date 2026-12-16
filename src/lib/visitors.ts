import "server-only";

import { and, eq, isNull, sql } from "drizzle-orm";

import { getDb, schema } from "@/lib/db";
import type { Invite } from "@/lib/db/schema";

/** Finds the visitor a sign-in belongs to, or creates one. A personal invite
 *  is the strongest match (it names the person), then an email; without
 *  either, the same name at the same company is treated as the same person
 *  coming back. */
export async function findOrCreateVisitor(input: {
  name: string;
  email?: string | null;
  company?: string | null;
  accessCodeId?: string | null;
  invite?: Invite | null;
}) {
  const db = await getDb();
  const invite = input.invite ?? null;
  const name = input.name.trim() || invite?.name || "";
  const email = input.email?.trim().toLowerCase() || invite?.email || null;
  const company = input.company?.trim() || invite?.company || null;

  const [byInvite] = invite
    ? await db.select().from(schema.visitors).where(eq(schema.visitors.inviteId, invite.id)).limit(1)
    : [];
  const [existing] = byInvite
    ? [byInvite]
    : email
    ? await db.select().from(schema.visitors).where(eq(schema.visitors.email, email)).limit(1)
    : await db
        .select()
        .from(schema.visitors)
        .where(
          and(
            isNull(schema.visitors.email),
            sql`lower(${schema.visitors.name}) = ${name.toLowerCase()}`,
            sql`coalesce(lower(${schema.visitors.company}), '') = ${(company ?? "").toLowerCase()}`,
          ),
        )
        .limit(1);

  if (existing) {
    /* A visitor written ahead with their invite (lib/leads) arrives for the
       first time now: that's when they were first seen. */
    const [{ n }] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.sessions)
      .where(eq(schema.sessions.visitorId, existing.id));
    const [updated] = await db
      .update(schema.visitors)
      .set({
        ...(Number(n) === 0 ? { firstSeen: new Date() } : {}),
        name,
        company: company ?? existing.company,
        email: existing.email ?? email,
        accessCodeId: existing.accessCodeId ?? input.accessCodeId ?? null,
        inviteId: existing.inviteId ?? invite?.id ?? null,
        lastSeen: new Date(),
      })
      .where(eq(schema.visitors.id, existing.id))
      .returning();
    return updated;
  }

  const [created] = await db
    .insert(schema.visitors)
    .values({ name, email, company, accessCodeId: input.accessCodeId ?? null, inviteId: invite?.id ?? null })
    .returning();
  return created;
}

export async function startSession(input: {
  visitorId: string;
  userAgent: string | null;
  ipHash: string | null;
  device: string | null;
  referrer: string | null;
  country: string | null;
  accessCodeId: string | null;
  inviteId: string | null;
}) {
  const db = await getDb();
  const [session] = await db.insert(schema.sessions).values(input).returning();
  return session;
}

/** Bumps last-seen on the visitor and the session; cheap, called per track. */
export async function touch(visitorId: string, sessionId: string) {
  const db = await getDb();
  const now = new Date();
  await db.update(schema.visitors).set({ lastSeen: now }).where(eq(schema.visitors.id, visitorId));
  await db.update(schema.sessions).set({ lastSeen: now }).where(eq(schema.sessions.id, sessionId));
}
