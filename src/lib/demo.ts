import "server-only";

import { after } from "next/server";
import { and, desc, eq, ne, sql } from "drizzle-orm";

import { prepareWelcome } from "@/lib/agent/prepared-welcome";
import { writeTeaser } from "@/lib/agent/invite-teaser";
import { getDb, schema } from "@/lib/db";
import type { Invite } from "@/lib/db/schema";
import { getDemoInvite } from "@/lib/demo-ids";
import { demoPasswordMatches } from "@/lib/demo-password";
import { resetVisitorInbox, seedInviteVisitors } from "@/lib/inbox-reset";
import { isOpenDemo, openDemoInvitePasswordHash } from "@/lib/open-demo";
import { hashInvitePassword, makeInviteSlug, setInviteTeaser } from "@/lib/invites";
import { hasSubstance } from "@/lib/research/package";
import { researchFor, setResearch } from "@/lib/research/store";

/* ── The demo account ─────────────────────────────────────────────────────────
   One persistent invite (demo = true) the designer signs in with to run the whole
   first-visit flow as a prospective company would see it. Its password is
   DEMO_INVITE_PASSWORD (never stored in plain text: hashed like any invite).
   It starts as "Demo Reviewer", a Principal Product Designer candidate at
   Linear, and /admin can switch the company and role to test other
   scenarios and reset its inbox to run it again. Its research package is
   copied from another invite at the same company when there is one, or sent
   like any invite's (PATCH /api/agent/invites/:id/research). It never shows
   up in reports or analytics.
   ─────────────────────────────────────────────────────────────────────────── */

export const DEMO_DEFAULTS = { name: "Demo Reviewer", company: "Linear", role: "Principal Product Designer" } as const;

/** The demo invite, created the first time (seeded with research), and its
 *  password hash kept in step with DEMO_INVITE_PASSWORD. Null when there's
 *  no demo yet and no password to create it with. */
function demoPasswordHash() {
  const password = process.env.DEMO_INVITE_PASSWORD?.trim();
  if (password) return hashInvitePassword(password);
  if (isOpenDemo()) return openDemoInvitePasswordHash();
  return null;
}

export async function ensureDemoInvite(): Promise<Invite | null> {
  const hash = demoPasswordHash();
  const db = await getDb();
  const existing = await getDemoInvite();
  if (existing) {
    if (hash && existing.passwordHash !== hash) {
      const [updated] = await db
        .update(schema.invites)
        .set({ passwordHash: hash })
        .where(eq(schema.invites.id, existing.id))
        .returning();
      return updated ?? existing;
    }
    return existing;
  }
  if (!hash) return null;
  const [created] = await db
    .insert(schema.invites)
    .values({
      passwordHash: hash,
      slug: makeInviteSlug(),
      name: DEMO_DEFAULTS.name,
      company: DEMO_DEFAULTS.company,
      role: DEMO_DEFAULTS.role,
      note: "Demo account for testing the first-visit flow (lib/demo). Left out of reports.",
      demo: true,
    })
    .onConflictDoNothing()
    .returning();
  const invite = created ?? (await getDemoInvite());
  if (invite && created) await seedDemoContext(invite);
  return invite;
}

/** Sign-in with the demo password: the demo invite, or null when the
 *  password isn't it (or the demo was revoked). */
export async function demoInviteFor(password: string) {
  if (!demoPasswordMatches(password)) return null;
  const invite = await ensureDemoInvite();
  return invite && !invite.revokedAt ? invite : null;
}

export type DemoSeed = { seeded: "copied"; from: string } | { seeded: "none" };

/** A research package for the demo's company: a copy of the newest one
 *  another invite at the same company has (Folio never researches on its
 *  own). The role stays the demo's. A copy is followed, after the response,
 *  by the personal link's teaser and the prepared opening. */
export async function seedDemoContext(invite: Invite): Promise<DemoSeed> {
  const db = await getDb();
  const company = invite.company?.trim();
  if (!company) return { seeded: "none" };
  const donors = await db
    .select()
    .from(schema.invites)
    .where(and(ne(schema.invites.id, invite.id), sql`lower(${schema.invites.company}) = lower(${company})`))
    .orderBy(desc(schema.invites.researchAt), desc(schema.invites.createdAt))
    .limit(10);
  let research = null;
  for (const d of donors) {
    const r = await researchFor(d);
    if (hasSubstance(r)) {
      research = r;
      break;
    }
  }
  if (!research) return { seeded: "none" };
  const copy = { ...research, inbox: undefined, updatedAt: new Date().toISOString(), by: "admin" as const };
  await setResearch(invite.id, copy);
  after(async () => {
    const teaser = await writeTeaser(invite, copy).catch(() => null);
    if (teaser) await setInviteTeaser(invite.id, teaser);
    await prepareWelcome(invite.id).catch((err) => console.warn("[demo] welcome not prepared", err));
    await seedInviteVisitors(invite.id);
  });
  return { seeded: "copied", from: company };
}

/** Back to a first visit for the demo: every inbox item, thread and
 *  completion, plus its memories, page views and events. */
export async function resetDemo() {
  const invite = await getDemoInvite();
  if (!invite) return null;
  const db = await getDb();
  const visitors = await db.select().from(schema.visitors).where(eq(schema.visitors.inviteId, invite.id));
  for (const v of visitors) await resetVisitorInbox(v.id, { demo: true });
  return { inviteId: invite.id, visitors: visitors.length };
}

/** A different company or role to test: the demo's invite and visitor
 *  change, research is seeded for it, the old teaser and prepared welcome
 *  are cleared, and the inbox starts over. */
export async function switchDemo(input: { company: string; role: string }) {
  const invite = await ensureDemoInvite();
  if (!invite) return null;
  const company = input.company.trim().slice(0, 120);
  const role = input.role.trim().slice(0, 120) || null;
  const db = await getDb();
  const [updated] = await db
    .update(schema.invites)
    .set({ company, role, teaser: null, preparedWelcome: null, preparedAt: null, research: null, researchAt: null })
    .where(eq(schema.invites.id, invite.id))
    .returning();
  await db.update(schema.visitors).set({ company }).where(eq(schema.visitors.inviteId, invite.id));
  const seed = await seedDemoContext(updated);
  await resetDemo();
  return { invite: updated, seed };
}
