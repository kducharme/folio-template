import "server-only";

import { and, eq, isNull, or, sql } from "drizzle-orm";

import { atomically, getDb, schema } from "@/lib/db";
import { plannedItems } from "@/lib/inbox";
import { hashInvitePassword, makeInvitePassword, makeInviteSlug, personalUrl } from "@/lib/invites";
import { magicInviteUrl } from "@/lib/magic-link";
import type { Research } from "@/lib/research/package";

/* ── A lead, created whole ────────────────────────────────────────────────────
   One call from the owner's assistant (or approving an access request) becomes
   everything a visit needs, in one transaction: the company (matched by
   name), the job (matched by its URL), the person as a contact (matched by
   email or LinkedIn), their invite with a unique link and password, the
   visitor they'll sign in as, and their inbox, already written from the
   research package. Ids are generated up front so it can all go as one
   batch (lib/db atomically).
   ─────────────────────────────────────────────────────────────────────────── */

export type LeadSource = "referral" | "recruiter" | "cold" | "assistant_sourced" | "access_request";

export type LeadInput = {
  name: string;
  email?: string | null;
  company?: string | null;
  role?: string | null;
  jobUrl?: string | null;
  jobDescription?: string | null;
  companyUrl?: string | null;
  linkedin?: string | null;
  source?: LeadSource | null;
  compRange?: string | null;
  notes?: string | null;
  expiresAt?: Date | null;
  accessRequestId?: string | null;
  research?: Research | null;
  companyLogoUrl?: string | null;
};

export type Lead = {
  inviteId: string;
  visitorId: string;
  jobId: string | null;
  contactId: string;
  companyId: string | null;
  slug: string;
  url: string;
  /** Personal page with the password in the fragment. The link to send. */
  magicUrl: string;
  password: string;
};

const clean = (s: string | null | undefined) => s?.trim() || null;
export const companyKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");
/** A posting URL without its tracking: how a job is recognized when it comes in again. */
export const jobKey = (url: string) => {
  try {
    const u = new URL(url);
    return `${u.hostname.replace(/^www\./, "")}${u.pathname.replace(/\/$/, "")}`.toLowerCase();
  } catch {
    return url.trim().toLowerCase();
  }
};

/** What already exists for this lead: the company, the job and the person. */
async function existing(input: LeadInput) {
  const db = await getDb();
  const company = clean(input.company);
  const [found] = company
    ? await db.select().from(schema.companies).where(eq(schema.companies.nameKey, companyKey(company))).limit(1)
    : [];
  const email = clean(input.email)?.toLowerCase() ?? null;
  const linkedin = clean(input.linkedin);
  const [person] =
    email || linkedin
      ? await db
          .select()
          .from(schema.contacts)
          .where(
            or(
              email ? sql`lower(${schema.contacts.email}) = ${email}` : undefined,
              linkedin ? eq(schema.contacts.linkedinUrl, linkedin) : undefined,
            ),
          )
          .limit(1)
      : [];
  const url = clean(input.jobUrl);
  const jobs = url
    ? await db.select({ id: schema.jobs.id, url: schema.jobs.url }).from(schema.jobs).where(sql`${schema.jobs.url} is not null`)
    : [];
  const job = url ? jobs.find((j) => j.url && jobKey(j.url) === jobKey(url)) : undefined;
  return { company: found ?? null, contact: person ?? null, jobId: job?.id ?? null };
}

export async function createLead(input: LeadInput): Promise<Lead> {
  const name = input.name.trim();
  const company = clean(input.company);
  const role = clean(input.role);
  const email = clean(input.email)?.toLowerCase() ?? null;
  const companyLogoUrl = clean(input.companyLogoUrl) ?? undefined;
  const research = input.research
    ? { ...input.research, ...(companyLogoUrl ? { companyLogoUrl } : {}) }
    : companyLogoUrl
      ? ({ companyLogoUrl, audience: [], updatedAt: new Date().toISOString(), by: "assistant" } as Research)
      : null;
  const wantsJob = !!(company || role || clean(input.jobUrl) || clean(input.jobDescription));

  /* A unique password or slug collides vanishingly rarely; the unique
     indexes catch it and the whole thing is tried again. */
  for (let attempt = 0; ; attempt++) {
    const found = await existing(input);
    const ids = {
      company: company ? (found.company?.id ?? crypto.randomUUID()) : null,
      job: wantsJob ? (found.jobId ?? crypto.randomUUID()) : null,
      contact: found.contact?.id ?? crypto.randomUUID(),
      invite: crypto.randomUUID(),
      visitor: crypto.randomUUID(),
    };
    const password = makeInvitePassword();
    const slug = makeInviteSlug();
    const inboxRows = plannedItems({ name, company }, { company, role }, research).map((r) => ({ ...r, visitorId: ids.visitor }));
    try {
      await atomically((db) => [
        ...(company && !found.company
          ? [db.insert(schema.companies).values({ id: ids.company!, name: company, nameKey: companyKey(company), website: clean(input.companyUrl) })]
          : []),
        ...(ids.job && !found.jobId
          ? [
              db.insert(schema.jobs).values({
                id: ids.job,
                companyId: ids.company,
                title: role,
                url: clean(input.jobUrl),
                description: clean(input.jobDescription),
                source: input.source ?? null,
                compRange: clean(input.compRange),
                notes: clean(input.notes),
              }),
            ]
          : []),
        ...(found.contact
          ? [
              db
                .update(schema.contacts)
                .set({
                  companyId: found.contact.companyId ?? ids.company,
                  email: found.contact.email ?? email,
                  linkedinUrl: found.contact.linkedinUrl ?? clean(input.linkedin),
                })
                .where(eq(schema.contacts.id, found.contact.id)),
            ]
          : [
              db.insert(schema.contacts).values({
                id: ids.contact,
                companyId: ids.company,
                name,
                kind: input.source === "recruiter" ? "recruiter" : "lead",
                email,
                linkedinUrl: clean(input.linkedin),
              }),
            ]),
        ...(ids.job ? [db.insert(schema.jobContacts).values({ jobId: ids.job, contactId: ids.contact }).onConflictDoNothing()] : []),
        db.insert(schema.invites).values({
          id: ids.invite,
          passwordHash: hashInvitePassword(password),
          slug,
          name,
          company,
          email,
          note: clean(input.notes),
          role,
          jobPostingUrl: clean(input.jobUrl),
          companyUrl: clean(input.companyUrl),
          jobId: ids.job,
          contactId: ids.contact,
          source: input.source ?? null,
          research,
          researchAt: research ? new Date() : null,
          expiresAt: input.expiresAt ?? null,
        }),
        /* The visitor they'll sign in as, with their inbox already written:
           the link and the sign-in find it by the invite. */
        db.insert(schema.visitors).values({ id: ids.visitor, name, email, company, inviteId: ids.invite }),
        db.insert(schema.inboxItems).values(inboxRows),
        ...(input.accessRequestId
          ? [
              db
                .update(schema.accessRequests)
                .set({ status: "approved", decidedAt: new Date(), inviteId: ids.invite })
                .where(and(eq(schema.accessRequests.id, input.accessRequestId), isNull(schema.accessRequests.inviteId))),
            ]
          : []),
      ]);
    } catch (err) {
      const code = (err as { code?: string; cause?: { code?: string } }).code ?? (err as { cause?: { code?: string } }).cause?.code;
      /* 23505: a unique index (password, slug, a company that just arrived). */
      if (code === "23505" && attempt < 3) continue;
      throw err;
    }
    return {
      inviteId: ids.invite,
      visitorId: ids.visitor,
      jobId: ids.job,
      contactId: ids.contact,
      companyId: ids.company,
      slug,
      url: personalUrl(slug)!,
      magicUrl: magicInviteUrl(personalUrl(slug)!, password),
      password,
    };
  }
}
