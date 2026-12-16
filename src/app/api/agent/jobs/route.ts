import { and, desc, eq, gt, inArray } from "drizzle-orm";

import { getDb, schema } from "@/lib/db";
import { authorize, json, parseDate } from "@/lib/machine-api";

/* Jobs in the tracker, most recently updated first, each with its company
   and how many invites point at it. Filters: ?status=, ?updatedSince= (ISO).
   Bearer REPORT_API_TOKEN. */

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = await authorize(request, "GET /api/agent/jobs");
  if (denied) return denied;
  const params = new URL(request.url).searchParams;
  const since = parseDate(params.get("updatedSince"));
  if (since === null) return json({ error: "updatedSince must be an ISO date" }, 400);
  const status = params.get("status");
  const db = await getDb();
  const rows = await db
    .select({ job: schema.jobs, company: schema.companies })
    .from(schema.jobs)
    .leftJoin(schema.companies, eq(schema.companies.id, schema.jobs.companyId))
    .where(and(status ? eq(schema.jobs.status, status) : undefined, since ? gt(schema.jobs.updatedAt, since) : undefined))
    .orderBy(desc(schema.jobs.updatedAt))
    .limit(200);
  const ids = rows.map((r) => r.job.id);
  const invites = ids.length
    ? await db.select({ id: schema.invites.id, jobId: schema.invites.jobId }).from(schema.invites).where(inArray(schema.invites.jobId, ids))
    : [];
  return json({
    jobs: rows.map(({ job, company }) => ({
      jobId: job.id,
      title: job.title,
      company: company ? { id: company.id, name: company.name } : null,
      url: job.url,
      status: job.status,
      priority: job.priority,
      source: job.source,
      compRange: job.compRange,
      invites: invites.filter((i) => i.jobId === job.id).map((i) => i.id),
      createdAt: job.createdAt.toISOString(),
      updatedAt: job.updatedAt.toISOString(),
    })),
  });
}
