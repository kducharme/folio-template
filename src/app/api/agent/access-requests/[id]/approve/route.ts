import { z } from "zod";

import { approveAccessRequest, toJson } from "@/lib/access-requests";
import { approveBody, finishLead, inboxSummary } from "@/lib/lead-intake";
import { authorize, invalid, json, parseDate } from "@/lib/machine-api";
import { accept, generatedPlanError } from "@/lib/research/package";

/* Approves a pending access request: their lead is created from what they
   wrote (lib/leads), with anything in the body added (company, role,
   jobUrl, jobDescription, notes, compRange, a research package). Returns
   the one-click link (`magicUrl`) and, beside it, the page and password.
   This is the only time the password exists in plain text; the owner's
   assistant sends the email. Bearer REPORT_API_TOKEN. */

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(request: Request, ctx: RouteContext<"/api/agent/access-requests/[id]/approve">) {
  const denied = await authorize(request, "POST /api/agent/access-requests/:id/approve");
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return json({ error: "Not found" }, 404);

  /* The body is optional: none approves as requested. */
  const text = await request.text();
  let raw: unknown = {};
  try {
    if (text.trim()) raw = JSON.parse(text);
  } catch {
    return json({ error: "The body must be JSON" }, 400);
  }
  const parsed = approveBody.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const d = parsed.data;
  const planError = generatedPlanError(d.research);
  if (planError) return json({ error: planError }, 422);
  const expiresAt = parseDate(d.expiresAt);
  if (expiresAt === null) return json({ error: "expiresAt must be an ISO date" }, 400);

  const taken = d.research ? accept(d.research, null, "replace", "assistant") : null;
  if (taken && !taken.ok) {
    return json({ error: "The research package has personal details in text the visitor would see", rejected: taken.rejected }, 422);
  }
  const research = taken?.ok ? taken.research : null;

  const r = await approveAccessRequest(id, {
    company: d.company ?? undefined,
    role: d.role ?? undefined,
    jobUrl: d.jobUrl ?? undefined,
    jobDescription: d.jobDescription ?? undefined,
    notes: d.notes ?? undefined,
    compRange: d.compRange ?? undefined,
    research,
    expiresAt: expiresAt ?? null,
  });
  if (!r.ok) return json({ error: r.error }, r.status);
  const lead = r.lead!;
  const teaser = await finishLead(lead.inviteId, research);
  return json({
    inviteId: lead.inviteId,
    jobId: lead.jobId,
    slug: lead.slug,
    magicUrl: lead.magicUrl,
    url: lead.url,
    password: lead.password,
    visitorId: lead.visitorId,
    accessRequest: toJson(r.request),
    research: research ? { findings: research.audience.length, screened: taken?.ok ? taken.screened : [] } : null,
    inbox: await inboxSummary(lead.visitorId),
    teaser,
  });
}
