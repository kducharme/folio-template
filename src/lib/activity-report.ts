import "server-only";

import { and, asc, eq, gte, inArray, isNull, lte, or, sql, type AnyColumn } from "drizzle-orm";

import { getDb, schema } from "@/lib/db";
import { demoInviteIds } from "@/lib/demo-ids";
import { inboxProgress } from "@/lib/inbox";
import { inviteStatus, ownerInviteIds } from "@/lib/invites";
import { deviceLabel } from "@/lib/request-ip";

/* The activity report behind GET /api/agent/report: everyone who did anything
   in the window (sessions, pages, chat, clicks), with the owner's own invites and
   the demo account left out, plus invites nobody has used yet. Each visitor
   carries their inbox progress. A visitor written ahead with their invite
   (lib/leads) only counts once they've signed in; before that, opening
   their link shows under access. Durations are visible time, as the page
   tracker measures it. */

const WELCOME = "[[welcome]]";
const REPLY_CHARS = 500;

/** Events that are already covered elsewhere in the report (chat) or are
 *  bookkeeping, not something the visitor did. */
const SKIP_EVENTS = new Set(["chat_message", "chat_sent"]);
/** The ways in, reported together under `access`. */
const ACCESS_EVENTS = ["access_approved", "link_opened", "login_success"] as const;

const iso = (d: Date | string | null | undefined) => (d ? new Date(d).toISOString() : null);
const secs = (ms: number | null | undefined) => (ms == null ? null : Math.round(ms / 1000));

function clip(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

/** Tool names a stored message's parts rendered ("show_project_card"). */
function toolsIn(parts: unknown): string[] {
  if (!Array.isArray(parts)) return [];
  const names = parts.flatMap((p: { type?: string; toolName?: string }) => {
    if (p?.type === "dynamic-tool" && p.toolName) return [p.toolName];
    if (typeof p?.type === "string" && p.type.startsWith("tool-")) return [p.type.slice(5)];
    return [];
  });
  return [...new Set(names.map((n) => n.replace(/^mcp__[^_]+__/, "")))];
}

/** The report's event vocabulary: link clicks split into contact clicks and
 *  résumé downloads by where they point. */
function describeEvent(type: string, data: Record<string, unknown> | null) {
  const d = data ?? {};
  const str = (k: string) => (typeof d[k] === "string" ? (d[k] as string) : null);
  if (type === "link_clicked") {
    const href = str("href") ?? "";
    const label = str("label");
    if (/^mailto:|linkedin\.com|^tel:|calendly|cal\.com/i.test(href)) {
      return { type: "contact_click", detail: [label, href].filter(Boolean).join(": ") };
    }
    if (/resume|résumé|cv\b|\.pdf($|\?)/i.test(href)) return { type: "resume_download", detail: href };
    return { type: "link_clicked", detail: [label, href].filter(Boolean).join(": ") };
  }
  if (type === "restyle_requested") return { type: "restyle", detail: JSON.stringify(d.theme ?? d) };
  if (type === "block_opened" || type === "block_closed") {
    const what = [str("title"), str("subtitle")].filter(Boolean).join(" · ") || str("source") || (str("receipt") ? "answer receipt" : null);
    const via = str("via");
    return { type, detail: [what, via ? `(${via})` : null].filter(Boolean).join(" ") || null };
  }
  if (type === "chip_clicked" || type === "prompt_suggested_clicked") {
    return { type, detail: str("prompt") ?? str("label") ?? str("view") ?? str("to") ?? null };
  }
  if (type === "rate_limited") return { type, detail: str("reason") };
  return { type, detail: Object.keys(d).length ? JSON.stringify(d) : null };
}

export async function buildReport(since: Date, until: Date) {
  const db = await getDb();
  /* the designer himself and the demo account are never in a report. */
  const owners = new Set([...ownerInviteIds(), ...(await demoInviteIds())]);
  const inWindow = (col: AnyColumn) => and(gte(col, since), lte(col, until));

  /* Anyone with a session overlapping the window, or anything recorded in it. */
  const [bySession, byView, byChat, byEvent] = await Promise.all([
    db
      .selectDistinct({ id: schema.sessions.visitorId })
      .from(schema.sessions)
      .where(and(lte(schema.sessions.createdAt, until), gte(schema.sessions.lastSeen, since))),
    db.selectDistinct({ id: schema.pageViews.visitorId }).from(schema.pageViews).where(inWindow(schema.pageViews.enteredAt)),
    db
      .selectDistinct({ id: schema.chatThreads.visitorId })
      .from(schema.chatMessages)
      .innerJoin(schema.chatThreads, eq(schema.chatMessages.threadId, schema.chatThreads.id))
      .where(inWindow(schema.chatMessages.createdAt)),
    db.selectDistinct({ id: schema.events.visitorId }).from(schema.events).where(inWindow(schema.events.createdAt)),
  ]);
  const touched = [...new Set([...bySession, ...byView, ...byChat, ...byEvent].map((r) => r.id))];
  /* Only people who've signed in at least once. */
  const signedIn = touched.length
    ? await db.selectDistinct({ id: schema.sessions.visitorId }).from(schema.sessions).where(inArray(schema.sessions.visitorId, touched))
    : [];
  const activeIds = signedIn.map((r) => r.id);

  const people = activeIds.length
    ? (await db.select().from(schema.visitors).where(inArray(schema.visitors.id, activeIds))).filter(
        (v) => !(v.inviteId && owners.has(v.inviteId)),
      )
    : [];
  const ids = people.map((v) => v.id);

  const [sessions, views, chat, events, inviteRows, usedInvites] = await Promise.all([
    ids.length
      ? db
          .select()
          .from(schema.sessions)
          .where(
            and(
              inArray(schema.sessions.visitorId, ids),
              lte(schema.sessions.createdAt, until),
              gte(schema.sessions.lastSeen, since),
            ),
          )
          .orderBy(asc(schema.sessions.createdAt))
      : [],
    ids.length
      ? db
          .select()
          .from(schema.pageViews)
          .where(and(inArray(schema.pageViews.visitorId, ids), inWindow(schema.pageViews.enteredAt)))
          .orderBy(asc(schema.pageViews.enteredAt))
      : [],
    ids.length
      ? db
          .select({
            visitorId: schema.chatThreads.visitorId,
            role: schema.chatMessages.role,
            content: schema.chatMessages.content,
            parts: schema.chatMessages.parts,
            createdAt: schema.chatMessages.createdAt,
          })
          .from(schema.chatMessages)
          .innerJoin(schema.chatThreads, eq(schema.chatMessages.threadId, schema.chatThreads.id))
          .where(and(inArray(schema.chatThreads.visitorId, ids), inWindow(schema.chatMessages.createdAt)))
          .orderBy(asc(schema.chatMessages.createdAt))
      : [],
    ids.length
      ? db
          .select()
          .from(schema.events)
          .where(and(inArray(schema.events.visitorId, ids), inWindow(schema.events.createdAt)))
          .orderBy(asc(schema.events.createdAt))
      : [],
    db
      .select()
      .from(schema.invites)
      .where(
        and(
          isNull(schema.invites.revokedAt),
          or(isNull(schema.invites.expiresAt), gte(schema.invites.expiresAt, new Date())),
        ),
      )
      .orderBy(asc(schema.invites.createdAt)),
    db
      .selectDistinct({ id: schema.sessions.inviteId })
      .from(schema.sessions)
      .where(sql`${schema.sessions.inviteId} is not null`),
  ]);

  const group = <T extends { visitorId: string }>(rows: T[]) => {
    const map = new Map<string, T[]>();
    for (const r of rows) map.set(r.visitorId, [...(map.get(r.visitorId) ?? []), r]);
    return map;
  };
  const inboxes = await inboxProgress(ids);
  const sessionsBy = group(sessions);
  const viewsBy = group(views);
  const chatBy = group(chat);
  const eventsBy = group(events);

  const visitors = people
    .map((v) => {
      const isNew = v.firstSeen >= since && v.firstSeen <= until;
      const pages = viewsBy.get(v.id) ?? [];
      const timePerProject: Record<string, number> = {};
      for (const p of pages) {
        if (p.project && p.durationMs) timePerProject[p.project] = (timePerProject[p.project] ?? 0) + Math.round(p.durationMs / 1000);
      }
      const lastActivity = [
        v.lastSeen,
        ...(sessionsBy.get(v.id) ?? []).map((s) => s.lastSeen),
      ].sort((a, b) => b.getTime() - a.getTime())[0];
      return {
        /** For GET /api/agent/inbox/:visitorId. */
        visitorId: v.id,
        inviteId: v.inviteId,
        name: v.name,
        company: v.company,
        email: v.email,
        isNew,
        firstSeenEver: iso(v.firstSeen),
        lastSeen: iso(lastActivity),
        sessions: (sessionsBy.get(v.id) ?? []).map((s) => {
          const end = s.endedAt && s.endedAt < s.lastSeen ? s.endedAt : s.lastSeen;
          return {
            start: iso(s.createdAt),
            end: iso(end),
            durationSec: Math.max(0, Math.round((end.getTime() - s.createdAt.getTime()) / 1000)),
            device: s.device ?? deviceLabel(s.userAgent),
            referrer: s.referrer,
            country: s.country,
          };
        }),
        pageViews: pages.map((p) => ({
          path: p.path,
          project: p.project,
          enteredAt: iso(p.enteredAt),
          durationSec: secs(p.durationMs),
        })),
        timePerProject,
        /** Their inbox: items done of those not dismissed, items the agent
         *  added, and when they hit inbox zero. Null before their first
         *  visit to Home. */
        inbox: inboxes.get(v.id) ?? null,
        chat: (chatBy.get(v.id) ?? [])
          .filter((m) => !(m.role === "user" && m.content.trim() === WELCOME))
          .map((m) => ({
            at: iso(m.createdAt),
            role: m.role,
            content: m.role === "assistant" ? clip(m.content, REPLY_CHARS) : m.content,
            blocksRendered: m.role === "assistant" ? toolsIn(m.parts) : [],
          })),
        events: (eventsBy.get(v.id) ?? [])
          .filter((e) => !SKIP_EVENTS.has(e.type))
          .map((e) => ({ at: iso(e.createdAt), ...describeEvent(e.type, e.data as Record<string, unknown> | null), path: e.path })),
      };
    })
    .sort((a, b) => (b.lastSeen ?? "").localeCompare(a.lastSeen ?? ""));

  const used = new Set(usedInvites.map((r) => r.id));
  const unusedInvites = inviteRows
    .filter((i) => !used.has(i.id) && !owners.has(i.id) && inviteStatus(i) === "active")
    .map((i) => ({
      inviteId: i.id,
      name: i.name,
      company: i.company,
      createdAt: iso(i.createdAt),
      /** Opened their personal link without signing in yet. */
      linkOpens: i.linkOpens,
      linkOpenedAt: iso(i.linkOpenedAt),
    }));

  /* Research packages the owner's assistant sent in the window (lib/research). */
  const researchRows = await db
    .select({ id: schema.invites.id, name: schema.invites.name, company: schema.invites.company, research: schema.invites.research, at: schema.invites.researchAt })
    .from(schema.invites)
    .where(inWindow(schema.invites.researchAt))
    .orderBy(asc(schema.invites.researchAt));
  const research = researchRows
    .filter((r) => !owners.has(r.id))
    .map((r) => {
      const pkg = r.research as { audience?: unknown[]; inbox?: unknown[]; by?: string } | null;
      return {
        inviteId: r.id,
        name: r.name,
        company: r.company,
        findings: pkg?.audience?.length ?? 0,
        inboxPlan: !!pkg?.inbox?.length,
        by: pkg?.by ?? null,
        at: iso(r.at),
      };
    });

  /* The ways in: requests from the Request Access page, approvals, personal
     links opened and sign-ins. */
  const [requestRows, accessEventRows] = await Promise.all([
    db.select().from(schema.accessRequests).where(inWindow(schema.accessRequests.createdAt)).orderBy(asc(schema.accessRequests.createdAt)),
    db
      .select({
        type: schema.events.type,
        data: schema.events.data,
        at: schema.events.createdAt,
        visitorId: schema.visitors.id,
        name: schema.visitors.name,
        company: schema.visitors.company,
        inviteId: schema.visitors.inviteId,
      })
      .from(schema.events)
      .innerJoin(schema.visitors, eq(schema.visitors.id, schema.events.visitorId))
      .where(and(inArray(schema.events.type, [...ACCESS_EVENTS]), inWindow(schema.events.createdAt)))
      .orderBy(asc(schema.events.createdAt)),
  ]);
  const accessEvents = accessEventRows.filter((e) => !(e.inviteId && owners.has(e.inviteId)));
  const ofType = (type: (typeof ACCESS_EVENTS)[number]) =>
    accessEvents
      .filter((e) => e.type === type)
      .map((e) => ({
        at: iso(e.at),
        visitorId: e.visitorId,
        inviteId: e.inviteId,
        name: e.name,
        company: e.company,
        ...(type === "login_success" ? { via: (e.data as { via?: string } | null)?.via ?? null } : {}),
      }));
  const access = {
    requested: requestRows.map((r) => ({
      id: r.id,
      at: iso(r.createdAt),
      name: r.name,
      email: r.email,
      company: r.company,
      role: r.role,
      status: r.status,
    })),
    approved: ofType("access_approved"),
    linkOpened: ofType("link_opened"),
    loginSuccess: ofType("login_success"),
  };

  const newVisitors = visitors.filter((v) => v.isNew).length;
  return {
    window: { since: since.toISOString(), until: until.toISOString() },
    totals: {
      activeVisitors: visitors.length,
      newVisitors,
      returningVisitors: visitors.length - newVisitors,
      pageViews: visitors.reduce((n, v) => n + v.pageViews.length, 0),
      /** Messages the visitors sent (the agent's replies aren't counted). */
      chatMessages: visitors.reduce((n, v) => n + v.chat.filter((m) => m.role === "user").length, 0),
      /** Visitors who reached inbox zero during the window. */
      reachedInboxZero: visitors.filter((v) => {
        const at = v.inbox?.inboxZeroAt ? new Date(v.inbox.inboxZeroAt) : null;
        return !!at && at >= since && at <= until;
      }).length,
      accessRequested: access.requested.length,
      accessApproved: access.approved.length,
      linkOpens: access.linkOpened.length,
      logins: access.loginSuccess.length,
    },
    visitors,
    unusedInvites,
    access,
    research,
  };
}
