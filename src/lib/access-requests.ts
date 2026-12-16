import "server-only";

import { and, count, desc, eq, gt } from "drizzle-orm";

import { getDb, schema } from "@/lib/db";
import type { AccessRequest } from "@/lib/db/schema";
import { createLead, type Lead } from "@/lib/leads";
import { isSafeWebhookUrl } from "@/lib/public-url";
import type { Research } from "@/lib/research/package";

/* ── Access requests ──────────────────────────────────────────────────────────
   Someone without a link asks to see the portfolio (the Request Access page
   at the bare domain). the designer approves or denies in /admin or through the
   machine API; approving creates their whole lead (lib/leads) and hands back
   the link and password for the owner's assistant to send. The app never emails
   them itself. A new request can ping the owner's assistant through
   ACCESS_REQUEST_WEBHOOK_URL.
   ─────────────────────────────────────────────────────────────────────────── */

const HOUR = 60 * 60 * 1000;
/** Requests one network can send in an hour. */
const PER_NETWORK_PER_HOUR = 3;
/** Requests from everyone in an hour, so a flood can't fill the table. */
const PER_HOUR = 60;

export type AccessRequestInput = {
  name: string;
  email: string;
  company?: string | null;
  role?: string | null;
  linkedin?: string | null;
  message?: string | null;
};

export function toJson(r: AccessRequest) {
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    company: r.company,
    role: r.role,
    linkedin: r.linkedin,
    message: r.message,
    status: r.status,
    inviteId: r.inviteId,
    createdAt: r.createdAt.toISOString(),
    decidedAt: r.decidedAt?.toISOString() ?? null,
  };
}

/** Saves a request, or says it's over the limit. Notifies the webhook after. */
export async function createAccessRequest(input: AccessRequestInput, ipHash: string | null) {
  const db = await getDb();
  const since = new Date(Date.now() - HOUR);
  const [[mine], [all]] = await Promise.all([
    db
      .select({ n: count() })
      .from(schema.accessRequests)
      .where(and(eq(schema.accessRequests.ipHash, ipHash ?? ""), gt(schema.accessRequests.createdAt, since))),
    db.select({ n: count() }).from(schema.accessRequests).where(gt(schema.accessRequests.createdAt, since)),
  ]);
  if (Number(mine.n) >= PER_NETWORK_PER_HOUR || Number(all.n) >= PER_HOUR) return { ok: false as const };
  const [row] = await db
    .insert(schema.accessRequests)
    .values({
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      company: input.company?.trim() || null,
      role: input.role?.trim() || null,
      linkedin: input.linkedin?.trim() || null,
      message: input.message?.trim() || null,
      ipHash,
    })
    .returning();
  return { ok: true as const, request: row };
}

/** Tells the owner's assistant about a new request, when a webhook is set. Never
 *  throws: a request is saved whether or not anyone hears about it. */
export async function notifyWebhook(request: AccessRequest) {
  const url = process.env.ACCESS_REQUEST_WEBHOOK_URL;
  if (!url) return;
  if (!(await isSafeWebhookUrl(url))) {
    console.warn("[access] webhook URL is not a public https address; not called");
    return;
  }
  try {
    const res = await fetch(url, {
      method: "POST",
      redirect: "manual",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ type: "access_requested", request: toJson(request) }),
      signal: AbortSignal.timeout(5000),
    });
    if (res.status >= 300 && res.status < 400) {
      console.warn("[access] webhook redirected; not followed");
      return;
    }
    if (!res.ok) console.warn(`[access] webhook answered ${res.status}`);
  } catch (err) {
    console.warn("[access] webhook failed", err);
  }
}

export async function listAccessRequests(status?: string | null) {
  const db = await getDb();
  return db
    .select()
    .from(schema.accessRequests)
    .where(status ? eq(schema.accessRequests.status, status) : undefined)
    .orderBy(desc(schema.accessRequests.createdAt))
    .limit(200);
}

export async function getAccessRequest(id: string) {
  const db = await getDb();
  const [row] = await db.select().from(schema.accessRequests).where(eq(schema.accessRequests.id, id)).limit(1);
  return row ?? null;
}

export type Decision = { ok: true; request: AccessRequest; lead?: Lead } | { ok: false; status: 404 | 409; error: string };

/** Approves a pending request: their lead is created from what they wrote
 *  (anything in `extra` wins, a research package included). */
export async function approveAccessRequest(
  id: string,
  extra: Partial<{ company: string; role: string; jobUrl: string; jobDescription: string; notes: string; compRange: string; research: Research | null; expiresAt: Date | null }> = {},
): Promise<Decision> {
  const request = await getAccessRequest(id);
  if (!request) return { ok: false, status: 404, error: "Not found" };
  if (request.status !== "pending") return { ok: false, status: 409, error: `This request is already ${request.status}` };
  const lead = await createLead({
    name: request.name,
    email: request.email,
    company: extra.company ?? request.company,
    role: extra.role ?? request.role,
    linkedin: request.linkedin,
    jobUrl: extra.jobUrl,
    jobDescription: extra.jobDescription,
    notes: extra.notes ?? (request.message ? `They wrote: ${request.message}` : null),
    compRange: extra.compRange,
    research: extra.research ?? null,
    expiresAt: extra.expiresAt ?? null,
    source: "access_request",
    accessRequestId: request.id,
  });
  const db = await getDb();
  await db.insert(schema.events).values({ visitorId: lead.visitorId, type: "access_approved", path: null, data: { accessRequestId: id } });
  return { ok: true, request: (await getAccessRequest(id))!, lead };
}

export async function denyAccessRequest(id: string): Promise<Decision> {
  const request = await getAccessRequest(id);
  if (!request) return { ok: false, status: 404, error: "Not found" };
  if (request.status !== "pending") return { ok: false, status: 409, error: `This request is already ${request.status}` };
  const db = await getDb();
  const [row] = await db
    .update(schema.accessRequests)
    .set({ status: "denied", decidedAt: new Date() })
    .where(eq(schema.accessRequests.id, id))
    .returning();
  return { ok: true, request: row };
}
