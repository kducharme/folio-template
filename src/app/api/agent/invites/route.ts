import { getDb, schema } from "@/lib/db";
import { getAccessRequest } from "@/lib/access-requests";
import { finishLead, inboxSummary, inviteBody } from "@/lib/lead-intake";
import { createLead } from "@/lib/leads";
import { listInvites, SITE_URL } from "@/lib/invites";
import { authorize, invalid, json, parseDate, readJson } from "@/lib/machine-api";
import { accept, generatedPlanError } from "@/lib/research/package";

/* POST creates a lead from what the owner's assistant sends: the visitor, their
   invite with a unique link (/i/<slug>) and password, the company, job and
   contact records, and their inbox, written from the research package when
   there is one (lib/leads, lib/research). The plain password is returned
   only here. `magicUrl` is the link to send: the password rides in the
   fragment, the welcome page fills it in, and the visitor taps Sign in.
   `url` is that page without the key. The personal link's teaser is written
   before responding; the opening of "Why the designer, for <company>" is
   prepared after. GET lists every invite with its usage. Bearer REPORT_API_TOKEN
   (lib/machine-api). */

export const dynamic = "force-dynamic";
/* Writing the teaser is a model call. */
export const maxDuration = 120;

const LOGIN_URL = `${SITE_URL}/login`;

export async function POST(request: Request) {
  const denied = await authorize(request, "POST /api/agent/invites");
  if (denied) return denied;

  const raw = await readJson(request);
  if (raw === undefined) return json({ error: "The body must be JSON" }, 400);
  const parsed = inviteBody.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const d = parsed.data;
  const planError = generatedPlanError(d.research);
  if (planError) return json({ error: planError }, 422);
  const expiresAt = parseDate(d.expiresAt);
  if (expiresAt === null) return json({ error: "expiresAt must be an ISO date" }, 400);
  if (expiresAt && expiresAt <= new Date()) return json({ error: "expiresAt is in the past" }, 400);

  if (d.accessRequestId) {
    const req = await getAccessRequest(d.accessRequestId);
    if (!req) return json({ error: "No access request with that id" }, 404);
    if (req.status !== "pending") return json({ error: `That access request is already ${req.status}` }, 409);
  }

  /* Anything personal in the package is taken out (and listed back);
     personal text in what the visitor will read is refused. */
  const taken = d.research ? accept(d.research, null, "replace", "assistant") : null;
  if (taken && !taken.ok) {
    return json({ error: "The research package has personal details in text the visitor would see", rejected: taken.rejected }, 422);
  }
  const research = taken?.ok ? taken.research : null;

  const lead = await createLead({
    name: d.name,
    email: d.email,
    company: d.company,
    role: d.role ?? d.roleTitle,
    jobUrl: d.jobUrl ?? d.jobPostingUrl,
    jobDescription: d.jobDescription,
    companyUrl: d.companyUrl,
    linkedin: d.linkedin,
    source: d.source ?? (d.accessRequestId ? "access_request" : null),
    compRange: d.compRange,
    notes: d.notes ?? d.note,
    expiresAt,
    accessRequestId: d.accessRequestId,
    research,
    companyLogoUrl: d.companyLogoUrl,
  });
  if (d.accessRequestId) {
    const db = await getDb();
    await db.insert(schema.events).values({ visitorId: lead.visitorId, type: "access_approved", data: { accessRequestId: d.accessRequestId } });
  }
  const teaser = await finishLead(lead.inviteId, research);

  return json(
    {
      inviteId: lead.inviteId,
      jobId: lead.jobId,
      magicUrl: lead.magicUrl,
      url: lead.url,
      password: lead.password,
      slug: lead.slug,
      visitorId: lead.visitorId,
      contactId: lead.contactId,
      companyId: lead.companyId,
      name: d.name,
      company: d.company ?? null,
      email: d.email || null,
      role: d.role ?? d.roleTitle ?? null,
      expiresAt: expiresAt?.toISOString() ?? null,
      /* Older names for the link, kept for existing callers. `link` is the
         one-click url; `loginUrl` is the shared sign-in page. */
      link: lead.magicUrl,
      loginUrl: LOGIN_URL,
      research: research
        ? { findings: research.audience.length, screened: taken?.ok ? taken.screened : [], preparing: "the company-specific inbox opening, in the background" }
        : null,
      inbox: await inboxSummary(lead.visitorId),
      teaser,
    },
    201,
  );
}

export async function GET(request: Request) {
  const denied = await authorize(request, "GET /api/agent/invites");
  if (denied) return denied;
  return json({ invites: await listInvites() });
}
