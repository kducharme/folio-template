import "server-only";

import { asc, eq } from "drizzle-orm";
import { after } from "next/server";
import { z } from "zod";

import { writeTeaser, type Teaser } from "@/lib/agent/invite-teaser";
import { prepareWelcome } from "@/lib/agent/prepared-welcome";
import { getDb, schema } from "@/lib/db";
import { isWhy, regenerateInbox } from "@/lib/inbox";
import { seedInviteVisitors } from "@/lib/inbox-reset";
import { getInvite, setInviteTeaser } from "@/lib/invites";
import { researchInput, type Research } from "@/lib/research/package";
import { researchFor } from "@/lib/research/store";

/* What the owner's assistant sends to create a lead (POST /api/agent/invites, or
   approving an access request with extra detail), and what happens once
   it's created: the personal link's teaser is written, and the opening of
   "Why the designer, for <company>" is prepared from the research and put in their
   inbox, after the response. */

export const SOURCES = ["referral", "recruiter", "cold", "assistant_sourced", "access_request"] as const;

const text = (max: number) => z.string().trim().max(max).nullish();

/** The lead's own fields, shared by every way a lead comes in. */
export const leadDetails = {
  company: text(160),
  role: text(160),
  jobUrl: z.url({ protocol: /^https?$/ }).max(2000).nullish(),
  jobDescription: text(50_000),
  compRange: text(120),
  notes: text(4000),
  research: researchInput.nullish(),
  expiresAt: z.string().nullish(),
  companyLogoUrl: z.url({ protocol: /^https?$/ }).max(2000).nullish(),
};

export const inviteBody = z
  .object({
    name: z.string().trim().min(1).max(120),
    email: z.union([z.literal(""), z.email()]).nullish(),
    ...leadDetails,
    source: z.enum(SOURCES).nullish(),
    accessRequestId: z.uuid().nullish(),
    linkedin: z.url({ protocol: /^https?$/ }).max(500).nullish(),
    companyUrl: z.url({ protocol: /^https?$/ }).max(2000).nullish(),
    /* Older names for the same fields, still accepted. */
    note: text(4000),
    roleTitle: text(160),
    jobPostingUrl: z.url().max(2000).nullish(),
  })
  .strict();

/** Approving an access request can add what the request didn't have. */
export const approveBody = z.object(leadDetails).strict();

/** The teaser now (the link should be ready when the response arrives),
 *  the prepared opening after. Neither can fail the lead. */
export async function finishLead(inviteId: string, research: Research | null): Promise<Teaser | null> {
  const invite = await getInvite(inviteId);
  if (!invite) return null;
  const teaser = await writeTeaser(invite, research).catch((err) => {
    console.error("[lead] teaser", err);
    return null;
  });
  if (teaser) await setInviteTeaser(invite.id, teaser);
  if (research) {
    after(async () => {
      await prepareWelcome(invite.id).catch((err) => console.warn("[lead] opening not prepared", err));
      await seedInviteVisitors(invite.id);
    });
  }
  return teaser;
}

/** The inbox as it was written for them, for the response. */
export async function inboxSummary(visitorId: string) {
  const db = await getDb();
  return db
    .select({ slug: schema.inboxItems.slug, title: schema.inboxItems.title, preview: schema.inboxItems.preview, status: schema.inboxItems.status })
    .from(schema.inboxItems)
    .where(eq(schema.inboxItems.visitorId, visitorId))
    .orderBy(asc(schema.inboxItems.position));
}

/** Every visitor's inbox written again from the invite's current research,
 *  touching only items they haven't opened (lib/inbox regenerateInbox). When
 *  "Why the designer" is rewritten, its prepared opening is too, after the response. */
export async function regenerateLeadInbox(inviteId: string) {
  const invite = await getInvite(inviteId);
  if (!invite) return null;
  const research = await researchFor(invite);
  const db = await getDb();
  const visitors = await db.select().from(schema.visitors).where(eq(schema.visitors.inviteId, inviteId));
  const changes = [];
  for (const v of visitors) changes.push({ visitorId: v.id, ...(await regenerateInbox(v, invite, research)) });
  const whyRewritten = changes.some((c) => [...c.updated, ...c.added].some(isWhy));
  if (whyRewritten || !visitors.length) {
    await db.update(schema.invites).set({ preparedWelcome: null, preparedAt: null }).where(eq(schema.invites.id, inviteId));
    if (research) {
      after(async () => {
        await prepareWelcome(inviteId).catch((err) => console.warn("[lead] opening not prepared", err));
        await seedInviteVisitors(inviteId);
      });
    }
  }
  return { visitors: changes, preparingOpening: !!research && (whyRewritten || !visitors.length) };
}
