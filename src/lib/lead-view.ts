import "server-only";

import { and, asc, count, eq, inArray, max, min, ne, sql } from "drizzle-orm";

import { getDb, schema } from "@/lib/db";
import type { Invite } from "@/lib/db/schema";
import { getInbox, plannedItems } from "@/lib/inbox";
import { inviteStatus, personalUrl } from "@/lib/invites";
import { researchFor } from "@/lib/research/store";

/* Everything about one lead, for the owner's assistant (GET /api/agent/invites/:id,
   GET /api/agent/jobs/:id) and /admin: the invite, its job, company and
   contact, the research package, each visitor's inbox, and how they've
   engaged. Never the password or its hash. */

export async function engagement(inviteId: string, visitorIds: string[]) {
  const db = await getDb();
  const none = { sessions: 0, firstLogin: null, lastSeen: null, pageViews: 0, minutesOnPages: 0, messages: 0, events: {} as Record<string, number> };
  const [s] = await db
    .select({ n: count(), first: min(schema.sessions.createdAt), last: max(schema.sessions.lastSeen) })
    .from(schema.sessions)
    .where(eq(schema.sessions.inviteId, inviteId));
  if (!visitorIds.length) return { ...none, sessions: Number(s?.n ?? 0) };
  const [[pages], [messages], events] = await Promise.all([
    db
      .select({ n: count(), ms: sql<number>`coalesce(sum(${schema.pageViews.durationMs}), 0)::bigint` })
      .from(schema.pageViews)
      .where(inArray(schema.pageViews.visitorId, visitorIds)),
    db
      .select({ n: count() })
      .from(schema.chatMessages)
      .innerJoin(schema.chatThreads, eq(schema.chatThreads.id, schema.chatMessages.threadId))
      .where(
        and(
          inArray(schema.chatThreads.visitorId, visitorIds),
          eq(schema.chatMessages.role, "user"),
          ne(schema.chatMessages.content, "[[welcome]]"),
        ),
      ),
    db
      .select({ type: schema.events.type, n: count() })
      .from(schema.events)
      .where(inArray(schema.events.visitorId, visitorIds))
      .groupBy(schema.events.type),
  ]);
  const iso = (d: unknown) => (d ? new Date(d as string).toISOString() : null);
  return {
    sessions: Number(s?.n ?? 0),
    firstLogin: iso(s?.first),
    lastSeen: iso(s?.last),
    pageViews: Number(pages?.n ?? 0),
    minutesOnPages: Math.round(Number(pages?.ms ?? 0) / 60_000),
    messages: Number(messages?.n ?? 0),
    events: Object.fromEntries(events.map((e) => [e.type, Number(e.n)])),
  };
}

export async function leadRecords(invite: Pick<Invite, "jobId" | "contactId">) {
  const db = await getDb();
  const [job] = invite.jobId ? await db.select().from(schema.jobs).where(eq(schema.jobs.id, invite.jobId)).limit(1) : [];
  const [company] = job?.companyId
    ? await db.select().from(schema.companies).where(eq(schema.companies.id, job.companyId)).limit(1)
    : [];
  const [contact] = invite.contactId
    ? await db.select().from(schema.contacts).where(eq(schema.contacts.id, invite.contactId)).limit(1)
    : [];
  return {
    job: job
      ? {
          id: job.id,
          title: job.title,
          url: job.url,
          status: job.status,
          priority: job.priority,
          source: job.source,
          compRange: job.compRange,
          notes: job.notes,
          hasDescription: !!job.description,
          createdAt: job.createdAt.toISOString(),
          updatedAt: job.updatedAt.toISOString(),
        }
      : null,
    company: company ? { id: company.id, name: company.name, website: company.website } : null,
    contact: contact
      ? { id: contact.id, name: contact.name, kind: contact.kind, title: contact.title, email: contact.email, linkedinUrl: contact.linkedinUrl }
      : null,
  };
}

export async function inviteDetail(invite: Invite) {
  const db = await getDb();
  const visitors = await db
    .select({ id: schema.visitors.id, name: schema.visitors.name, firstSeen: schema.visitors.firstSeen, lastSeen: schema.visitors.lastSeen })
    .from(schema.visitors)
    .where(eq(schema.visitors.inviteId, invite.id))
    .orderBy(asc(schema.visitors.firstSeen));
  const [records, research, usage, inboxes, request] = await Promise.all([
    leadRecords(invite),
    researchFor(invite),
    engagement(
      invite.id,
      visitors.map((v) => v.id),
    ),
    Promise.all(visitors.map(async (v) => ({ visitorId: v.id, ...(await getInbox(v.id)) }))),
    db
      .select({ id: schema.accessRequests.id, createdAt: schema.accessRequests.createdAt })
      .from(schema.accessRequests)
      .where(eq(schema.accessRequests.inviteId, invite.id))
      .limit(1),
  ]);
  return {
    invite: {
      inviteId: invite.id,
      name: invite.name,
      email: invite.email,
      company: invite.company,
      role: invite.role,
      notes: invite.note,
      source: invite.source,
      url: personalUrl(invite.slug),
      slug: invite.slug,
      status: inviteStatus(invite),
      isDemo: invite.demo,
      linkOpens: invite.linkOpens,
      linkOpenedAt: invite.linkOpenedAt?.toISOString() ?? null,
      hasTeaser: invite.teaser != null,
      openingPreparedAt: invite.preparedAt?.toISOString() ?? null,
      accessRequestId: request[0]?.id ?? null,
      createdAt: invite.createdAt.toISOString(),
      expiresAt: invite.expiresAt?.toISOString() ?? null,
      revokedAt: invite.revokedAt?.toISOString() ?? null,
    },
    ...records,
    research,
    inboxPlan: plannedItems(invite, invite, research).map((p) => ({ slug: p.slug, title: p.title, source: p.source })),
    inbox: inboxes.map((i) => ({
      visitorId: i.visitorId,
      inboxZeroAt: i.inboxZeroAt,
      items: i.items.map((it) => ({
        id: it.id,
        slug: it.slug,
        title: it.title,
        preview: it.preview,
        status: it.status,
        kind: it.kind,
        source: it.source,
        reason: it.reason,
        openedAt: it.openedAt,
        completedAt: it.completedAt,
      })),
    })),
    engagement: { ...usage, linkOpens: invite.linkOpens },
  };
}
