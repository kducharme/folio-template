import { eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "@/lib/db";
import { personalUrl, inviteStatus } from "@/lib/invites";
import { engagement } from "@/lib/lead-view";
import { authorize, json } from "@/lib/machine-api";

/* One job: its fields (the posting's text included), company, contacts, and
   every invite for it with engagement. Bearer REPORT_API_TOKEN. */

export const dynamic = "force-dynamic";

export async function GET(request: Request, ctx: RouteContext<"/api/agent/jobs/[id]">) {
  const denied = await authorize(request, "GET /api/agent/jobs/:id");
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return json({ error: "Not found" }, 404);
  const db = await getDb();
  const [job] = await db.select().from(schema.jobs).where(eq(schema.jobs.id, id)).limit(1);
  if (!job) return json({ error: "Not found" }, 404);
  const [[company], contacts, invites] = await Promise.all([
    job.companyId ? db.select().from(schema.companies).where(eq(schema.companies.id, job.companyId)).limit(1) : Promise.resolve([]),
    db
      .select({ contact: schema.contacts })
      .from(schema.jobContacts)
      .innerJoin(schema.contacts, eq(schema.contacts.id, schema.jobContacts.contactId))
      .where(eq(schema.jobContacts.jobId, id)),
    db.select().from(schema.invites).where(eq(schema.invites.jobId, id)),
  ]);
  const visitors = invites.length
    ? await db
        .select({ id: schema.visitors.id, inviteId: schema.visitors.inviteId })
        .from(schema.visitors)
        .where(inArray(schema.visitors.inviteId, invites.map((i) => i.id)))
    : [];
  return json({
    job: {
      jobId: job.id,
      title: job.title,
      url: job.url,
      description: job.description,
      status: job.status,
      priority: job.priority,
      source: job.source,
      referrer: job.referrer,
      compRange: job.compRange,
      notes: job.notes,
      createdAt: job.createdAt.toISOString(),
      updatedAt: job.updatedAt.toISOString(),
    },
    company: company ?? null,
    contacts: contacts.map((c) => c.contact),
    invites: await Promise.all(
      invites.map(async (i) => ({
        inviteId: i.id,
        name: i.name,
        url: personalUrl(i.slug),
        status: inviteStatus(i),
        hasResearch: i.research != null,
        engagement: await engagement(
          i.id,
          visitors.filter((v) => v.inviteId === i.id).map((v) => v.id),
        ),
      })),
    ),
  });
}
