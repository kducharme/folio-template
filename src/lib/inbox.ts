import "server-only";

import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";

import { getKnowledge, getProjects } from "@/lib/content";
import { designerBranding, reachOutInboxTitle, whyInboxTitle } from "@/lib/designer";
import { getDb, schema } from "@/lib/db";
import type { InboxItemRow, Invite, Visitor } from "@/lib/db/schema";
import { customItem, hasSubstance, type Research } from "@/lib/research/package";
import { researchFor } from "@/lib/research/store";

import {
  INTRO,
  isLive as live,
  isWhy,
  nextItem,
  REACH_OUT,
  whySlug,
  type InboxItem,
  type InboxState,
  type InboxStatus,
  type MoveResult,
} from "./inbox-types";

/* ── The inbox ────────────────────────────────────────────────────────────────
   Each visitor's landing experience: a short list of items, each its own
   conversation, finishable to inbox zero. It's written for them when their
   invite is created, always the same three in the same order: Introduction
   (who the designer is, personal to them but not to their company), Why the designer for
   their company (the research package can write this one), and Reach out,
   always last. The agent adds topics as they show interest,
   up to OPEN_CAP open at once. Everything that changes an item
   goes through this file, which only allows the moves below, so neither the
   client nor the model can set arbitrary state:
     unread → open        opened
     unread|open → done   the agent (its goal met) or the visitor
     unread|open → dismissed   the visitor; never Reach out
     dismissed → unread   the agent adds the topic again
   Keyed to the visitor, and a visitor is one invite, so the same person sees
   the same inbox on any device, and two invites never share one.
   ─────────────────────────────────────────────────────────────────────────── */

export type { InboxItem, InboxState, InboxStatus, MoveResult } from "./inbox-types";
export { INTRO, REACH_OUT, isWhy, landingItem, nextItem, progress, whySlug } from "./inbox-types";

const INTRO_POSITION = 0;
const WHY_POSITION = 10;
const REACH_OUT_POSITION = 1000;
/** At most this many unread or open items at once (Reach out included). */
export const OPEN_CAP = 6;

const toItem = (r: InboxItemRow): InboxItem => ({
  id: r.id,
  slug: r.slug,
  title: r.title,
  preview: r.preview,
  kind: r.kind as InboxItem["kind"],
  status: r.status as InboxStatus,
  position: r.position,
  reason: r.reason,
  body: r.body,
  source: r.source as InboxItem["source"],
  createdAt: r.createdAt.toISOString(),
  openedAt: r.openedAt?.toISOString() ?? null,
  completedAt: r.completedAt?.toISOString() ?? null,
});

/* ── Topics the agent can add ─────────────────────────────────────────────── */

export type Topic = { title: string; brief: string };

/** Everything the agent may add as an item, each grounded in the designer's content:
 *  a few named threads through the work, and any project by its slug. */
export function topics(): Record<string, Topic> {
  const { firstName } = designerBranding();
  const named: Record<string, Topic> = {
    "working-with-engineers": {
      title: `How ${firstName} works with engineers`,
      brief: "how I work with engineering and product (knowledge/how-i-work), with an example from the projects",
    },
    "design-philosophy": {
      title: `How ${firstName} thinks about design`,
      brief: "the beliefs I'd defend and the principles in my work (knowledge/design-philosophy)",
    },
    "earlier-work": {
      title: "Earlier work",
      brief: "other companies and projects in the portfolio as supporting evidence for the headline work",
    },
  };
  for (const k of getKnowledge()) {
    if (k.slug === "tldr" || k.slug === "faq") continue;
    const key = k.slug;
    if (!named[key]) named[key] = { title: k.title, brief: `the ${k.title} notes (knowledge/${k.slug})` };
  }
  for (const p of getProjects()) {
    if (!named[p.slug]) named[p.slug] = { title: p.title, brief: `the ${p.title} case study (projects/${p.slug})` };
  }
  return named;
}

/* ── The items, written for this visitor ───────────────────────────────────── */

type PlannedRow = Pick<typeof schema.inboxItems.$inferInsert, "slug" | "title" | "preview" | "body" | "position" | "kind" | "source">;

/** The three items every inbox opens with, written for this visitor: the
 *  introduction (by first name, with the role when there is one), the
 *  company-specific case (the research package's copy when it wrote one),
 *  and Reach out. Pure, so a new invite can write them in its own
 *  transaction. */
export function plannedItems(
  visitor: Pick<Visitor, "name" | "company">,
  invite: Pick<Invite, "company" | "role"> | null,
  research: Research | null,
): PlannedRow[] {
  const first = visitor.name.trim().split(/\s+/)[0] || "there";
  const company = invite?.company ?? visitor.company ?? null;
  const role = invite?.role ?? null;
  const custom = customItem(research);
  const tailored = hasSubstance(research);
  return [
    {
      slug: INTRO,
      position: INTRO_POSITION,
      title: "Introduction",
      preview: role
        ? `${first}, the short version of me for a ${role} role: where I come from, what I'm building now, and how I work.`
        : `${first}, the short version of me: where I come from, what I'm building now, and how I work.`,
      body: null,
      source: "default",
    },
    {
      slug: whySlug(company),
      position: WHY_POSITION,
      title: custom?.title ?? whyInboxTitle(company),
      preview:
        custom?.preview ??
        (tailored
          ? `How my agent work lines up with what ${role ? `the ${role} role` : "this role"} needs.`
          : "The short case for hiring me, and the work that backs it up."),
      body: custom?.body ?? null,
      source: custom ? "research" : "default",
    },
    {
      slug: REACH_OUT,
      position: REACH_OUT_POSITION,
      title: reachOutInboxTitle(),
      preview: "Saved the best for last: the real me, one message away.",
      body: null,
      source: "default",
    },
  ].map((d) => ({ ...d, kind: "default" }));
}

/** The planned row an item fills: the same slug, or for the company item,
 *  any why slug (a company renamed, or an inbox from before why-<company>). */
const fills = (p: Pick<PlannedRow, "slug">, slug: string) => p.slug === slug || (isWhy(p.slug) && isWhy(slug));

/* ── Reading ──────────────────────────────────────────────────────────────── */

async function rows(visitorId: string) {
  const db = await getDb();
  return db
    .select()
    .from(schema.inboxItems)
    .where(eq(schema.inboxItems.visitorId, visitorId))
    .orderBy(asc(schema.inboxItems.position), asc(schema.inboxItems.createdAt));
}

export async function getInbox(visitorId: string): Promise<InboxState> {
  const db = await getDb();
  const [items, [v]] = await Promise.all([
    rows(visitorId),
    db.select({ at: schema.visitors.inboxZeroAt }).from(schema.visitors).where(eq(schema.visitors.id, visitorId)).limit(1),
  ]);
  return { items: items.map(toItem), inboxZeroAt: v?.at?.toISOString() ?? null };
}

/** The item, only if it's this visitor's. */
export async function getItem(visitorId: string, itemId: string) {
  const db = await getDb();
  const [row] = await db
    .select()
    .from(schema.inboxItems)
    .where(and(eq(schema.inboxItems.id, itemId), eq(schema.inboxItems.visitorId, visitorId)))
    .limit(1);
  return row ? toItem(row) : null;
}

export async function getItemBySlug(visitorId: string, slug: string) {
  const db = await getDb();
  const [row] = await db
    .select()
    .from(schema.inboxItems)
    .where(and(eq(schema.inboxItems.slug, slug), eq(schema.inboxItems.visitorId, visitorId)))
    .limit(1);
  return row ? toItem(row) : null;
}

/* ── Creating ─────────────────────────────────────────────────────────────── */

/** The visitor's inbox, writing the three items the first time. A thread
 *  from before the inbox existed becomes the introduction's conversation,
 *  and an inbox from before the introduction gets one (backfillIntro). */
export async function ensureInbox(visitor: Pick<Visitor, "id" | "name" | "company" | "inviteId">): Promise<InboxState> {
  const existing = await rows(visitor.id);
  if (existing.length) {
    if (!existing.some((i) => i.slug === INTRO)) await backfillIntro(visitor, existing);
    return getInbox(visitor.id);
  }
  const db = await getDb();
  const [invite] = visitor.inviteId
    ? await db.select().from(schema.invites).where(eq(schema.invites.id, visitor.inviteId)).limit(1)
    : [];
  const research = invite ? await researchFor(invite).catch(() => null) : null;
  await db
    .insert(schema.inboxItems)
    .values(plannedItems(visitor, invite ?? null, research).map((d) => ({ ...d, visitorId: visitor.id })))
    .onConflictDoNothing();
  const intro = await getItemBySlug(visitor.id, INTRO);
  const [legacy] = await db
    .select({ id: schema.chatThreads.id })
    .from(schema.chatThreads)
    .where(and(eq(schema.chatThreads.visitorId, visitor.id), isNull(schema.chatThreads.inboxItemId)))
    .orderBy(desc(schema.chatThreads.updatedAt))
    .limit(1);
  if (intro && legacy) {
    await db.update(schema.chatThreads).set({ inboxItemId: intro.id }).where(eq(schema.chatThreads.id, legacy.id));
    await db.update(schema.inboxItems).set({ status: "open", openedAt: new Date() }).where(eq(schema.inboxItems.id, intro.id));
  }
  return getInbox(visitor.id);
}

/** An inbox written before the introduction existed: its "Welcome to your
 *  inbox" item becomes the introduction, keeping its status and its
 *  conversation; an inbox without one (an older research plan) gets the
 *  introduction added first, unread. Everything else stays as it is. */
async function backfillIntro(visitor: Pick<Visitor, "id" | "name" | "company" | "inviteId">, existing: InboxItemRow[]) {
  const db = await getDb();
  const [invite] = visitor.inviteId
    ? await db.select().from(schema.invites).where(eq(schema.invites.id, visitor.inviteId)).limit(1)
    : [];
  const intro = plannedItems(visitor, invite ?? null, null)[0];
  const welcome = existing.find((i) => i.slug === "welcome");
  if (welcome) {
    await db
      .update(schema.inboxItems)
      .set({ slug: intro.slug, title: intro.title, preview: intro.preview, body: null, position: INTRO_POSITION, kind: "default" })
      .where(eq(schema.inboxItems.id, welcome.id));
    return;
  }
  const position = Math.min(INTRO_POSITION, ...existing.map((i) => i.position - 10));
  await db.insert(schema.inboxItems).values({ ...intro, position, visitorId: visitor.id }).onConflictDoNothing();
  await db.update(schema.visitors).set({ inboxZeroAt: null }).where(eq(schema.visitors.id, visitor.id));
}

/** The item's conversation, created on first use. */
export async function threadForItem(visitorId: string, itemId: string) {
  const db = await getDb();
  const [found] = await db
    .select()
    .from(schema.chatThreads)
    .where(and(eq(schema.chatThreads.inboxItemId, itemId), eq(schema.chatThreads.visitorId, visitorId)))
    .limit(1);
  if (found) return found;
  const [created] = await db
    .insert(schema.chatThreads)
    .values({ visitorId, inboxItemId: itemId })
    .onConflictDoNothing()
    .returning();
  if (created) return created;
  const [raced] = await db.select().from(schema.chatThreads).where(eq(schema.chatThreads.inboxItemId, itemId)).limit(1);
  return raced;
}

/* ── Moves ────────────────────────────────────────────────────────────────── */

async function logEvent(visitorId: string, type: string, data: Record<string, unknown>) {
  const db = await getDb();
  await db.insert(schema.events).values({ visitorId, type, path: "/", data });
}

async function result(visitorId: string, itemId: string | null, reachedZero = false, note?: string): Promise<MoveResult> {
  const state = await getInbox(visitorId);
  const item = itemId ? (state.items.find((i) => i.id === itemId) ?? null) : null;
  return { ...state, item, reachedZero, next: nextItem(state.items, itemId ?? undefined), note };
}

/** Every item done or dismissed: inbox zero, once. */
async function checkZero(visitorId: string) {
  const items = await rows(visitorId);
  if (!items.length || items.some((i) => live({ status: i.status as InboxStatus }))) return false;
  const db = await getDb();
  const [set] = await db
    .update(schema.visitors)
    .set({ inboxZeroAt: new Date() })
    .where(and(eq(schema.visitors.id, visitorId), isNull(schema.visitors.inboxZeroAt)))
    .returning({ id: schema.visitors.id });
  if (set) await logEvent(visitorId, "inbox_zero", { items: items.length });
  return !!set;
}

export async function openItem(visitorId: string, itemId: string) {
  const item = await getItem(visitorId, itemId);
  if (!item) return null;
  if (item.status === "unread") {
    const db = await getDb();
    await db.update(schema.inboxItems).set({ status: "open", openedAt: new Date() }).where(eq(schema.inboxItems.id, item.id));
    await logEvent(visitorId, "item_opened", { item: item.slug });
  }
  return result(visitorId, item.id);
}

export async function completeItem(visitorId: string, itemId: string, by: "agent" | "visitor") {
  const item = await getItem(visitorId, itemId);
  if (!item) return null;
  if (!live(item)) return result(visitorId, item.id, false, `It's already ${item.status}.`);
  const db = await getDb();
  await db
    .update(schema.inboxItems)
    .set({ status: "done", completedAt: new Date(), openedAt: item.openedAt ? undefined : new Date() })
    .where(eq(schema.inboxItems.id, item.id));
  await logEvent(visitorId, "item_completed", { item: item.slug, by });
  return result(visitorId, item.id, await checkZero(visitorId));
}

export async function dismissItem(visitorId: string, itemId: string) {
  const item = await getItem(visitorId, itemId);
  if (!item) return null;
  if (item.slug === REACH_OUT) return result(visitorId, item.id, false, "Reach out always stays.");
  if (!live(item)) return result(visitorId, item.id, false, `It's already ${item.status}.`);
  const db = await getDb();
  await db.update(schema.inboxItems).set({ status: "dismissed" }).where(eq(schema.inboxItems.id, item.id));
  await logEvent(visitorId, "item_dismissed", { item: item.slug });
  return result(visitorId, item.id, await checkZero(visitorId));
}

/** A topic the visitor showed interest in, added (or brought back) as an
 *  item, before Reach out. Refused past the cap or for an unknown topic. */
export async function addItem(
  visitorId: string,
  input: { topic: string; preview: string; reason: string; source: "agent" | "admin" },
): Promise<MoveResult> {
  const topic = topics()[input.topic];
  if (!topic) return result(visitorId, null, false, `"${input.topic}" isn't a topic I can add.`);
  const db = await getDb();
  const items = await rows(visitorId);
  const same = items.find((i) => i.slug === input.topic);
  if (same && same.status !== "dismissed") return result(visitorId, same.id, false, `"${same.title}" is already in the inbox.`);
  if (items.filter((i) => live({ status: i.status as InboxStatus })).length >= OPEN_CAP) {
    return result(visitorId, null, false, `The inbox already has ${OPEN_CAP} open items; nothing was added.`);
  }
  const position = Math.max(10, ...items.filter((i) => i.slug !== REACH_OUT).map((i) => i.position)) + 10;
  const preview = input.preview.trim().slice(0, 160);
  const reason = input.reason.trim().slice(0, 240);
  let id: string;
  if (same) {
    await db
      .update(schema.inboxItems)
      .set({ status: "unread", position, preview, reason, source: input.source, completedAt: null })
      .where(eq(schema.inboxItems.id, same.id));
    id = same.id;
  } else {
    const [row] = await db
      .insert(schema.inboxItems)
      .values({ visitorId, slug: input.topic, title: topic.title, preview, kind: "added", status: "unread", position, reason, source: input.source })
      .returning({ id: schema.inboxItems.id });
    id = row.id;
  }
  /* Something new to do: inbox zero isn't zero any more. */
  await db.update(schema.visitors).set({ inboxZeroAt: null }).where(eq(schema.visitors.id, visitorId));
  await logEvent(visitorId, "item_added", { item: input.topic, reason, source: input.source });
  return result(visitorId, id);
}

/** The inbox written again from new research, touching only what they
 *  haven't opened: an unread item of the three gets its new copy (and loses
 *  any opening prepared for it), one they don't have yet is added, and an
 *  unread item from an older plan that isn't one of the three goes.
 *  Anything opened, done or dismissed, and anything the agent added for
 *  them, stays as it is. */
export async function regenerateInbox(
  visitor: Pick<Visitor, "id" | "name" | "company" | "inviteId">,
  invite: Pick<Invite, "company" | "role">,
  research: Research | null,
) {
  const db = await getDb();
  const before = await rows(visitor.id);
  if (before.length && !before.some((i) => i.slug === INTRO)) await backfillIntro(visitor, before);
  const items = await rows(visitor.id);
  const plan = plannedItems(visitor, invite, research);
  const changed = { updated: [] as string[], added: [] as string[], removed: [] as string[], kept: [] as string[] };
  const matched = new Set<string>();
  for (const p of plan) {
    const have = items.find((i) => !matched.has(i.id) && fills(p, i.slug));
    if (have) matched.add(have.id);
    if (!have) {
      await db.insert(schema.inboxItems).values({ ...p, visitorId: visitor.id }).onConflictDoNothing();
      changed.added.push(p.slug);
    } else if (have.status === "unread") {
      await db.delete(schema.chatThreads).where(eq(schema.chatThreads.inboxItemId, have.id));
      await db
        .update(schema.inboxItems)
        .set({ slug: p.slug, title: p.title, preview: p.preview, body: p.body, position: p.position, source: p.source, kind: p.kind })
        .where(eq(schema.inboxItems.id, have.id));
      changed.updated.push(p.slug);
    } else changed.kept.push(have.slug);
  }
  for (const i of items) {
    if (matched.has(i.id)) continue;
    if (i.status === "unread" && i.kind === "default" && i.slug !== REACH_OUT) {
      await db.delete(schema.inboxItems).where(eq(schema.inboxItems.id, i.id));
      changed.removed.push(i.slug);
    } else changed.kept.push(i.slug);
  }
  if (changed.added.length) await db.update(schema.visitors).set({ inboxZeroAt: null }).where(eq(schema.visitors.id, visitor.id));
  return changed;
}

/** Back to a first visit: no items, threads or completion (and for the demo
 *  account, none of its memories, page views or events either). The defaults
 *  are written again on the next load. */
export async function resetInbox(visitorId: string, opts: { demo?: boolean } = {}) {
  const db = await getDb();
  await db.delete(schema.chatThreads).where(eq(schema.chatThreads.visitorId, visitorId));
  await db.delete(schema.inboxItems).where(eq(schema.inboxItems.visitorId, visitorId));
  await db.update(schema.visitors).set({ inboxZeroAt: null }).where(eq(schema.visitors.id, visitorId));
  if (opts.demo) {
    await db.delete(schema.memories).where(eq(schema.memories.visitorId, visitorId));
    await db.delete(schema.caseViews).where(eq(schema.caseViews.visitorId, visitorId));
    await db.delete(schema.pageViews).where(eq(schema.pageViews.visitorId, visitorId));
    await db.delete(schema.chatInsights).where(eq(schema.chatInsights.visitorId, visitorId));
    await db.delete(schema.events).where(eq(schema.events.visitorId, visitorId));
  }
}

/** Per-visitor progress, for reports and admin. */
export async function inboxProgress(visitorIds: string[]) {
  if (!visitorIds.length) return new Map<string, { done: number; total: number; added: number; inboxZeroAt: string | null }>();
  const db = await getDb();
  const [counts, zero] = await Promise.all([
    db
      .select({
        visitorId: schema.inboxItems.visitorId,
        done: sql<number>`count(*) filter (where ${schema.inboxItems.status} = 'done')::int`,
        total: sql<number>`count(*) filter (where ${schema.inboxItems.status} <> 'dismissed')::int`,
        added: sql<number>`count(*) filter (where ${schema.inboxItems.kind} = 'added')::int`,
      })
      .from(schema.inboxItems)
      .where(inArray(schema.inboxItems.visitorId, visitorIds))
      .groupBy(schema.inboxItems.visitorId),
    db
      .select({ id: schema.visitors.id, at: schema.visitors.inboxZeroAt })
      .from(schema.visitors)
      .where(inArray(schema.visitors.id, visitorIds)),
  ]);
  const at = new Map(zero.map((z) => [z.id, z.at?.toISOString() ?? null]));
  return new Map(
    counts.map((c) => [c.visitorId, { done: c.done, total: c.total, added: c.added, inboxZeroAt: at.get(c.visitorId) ?? null }]),
  );
}
