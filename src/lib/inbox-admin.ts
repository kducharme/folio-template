import "server-only";

import { and, asc, desc, eq, inArray } from "drizzle-orm";

import { getDb, schema } from "@/lib/db";
import { getInbox, type InboxItem } from "@/lib/inbox";
import { INBOX_EVENTS, inboxProgressOf } from "@/lib/inbox-progress";

/* Reading visitors' inboxes for the designer (/admin and GET /api/agent/inbox): the
   items with their reasons and timestamps, progress, inbox zero, and the
   inbox events. Read-only: every change goes through lib/inbox. */

export async function visitorInbox(visitorId: string) {
  const db = await getDb();
  const [row] = await db
    .select({ visitor: schema.visitors, demo: schema.invites.demo })
    .from(schema.visitors)
    .leftJoin(schema.invites, eq(schema.invites.id, schema.visitors.inviteId))
    .where(eq(schema.visitors.id, visitorId))
    .limit(1);
  if (!row) return null;
  const [inbox, events] = await Promise.all([
    getInbox(visitorId),
    db
      .select()
      .from(schema.events)
      .where(and(eq(schema.events.visitorId, visitorId), inArray(schema.events.type, [...INBOX_EVENTS])))
      .orderBy(desc(schema.events.createdAt))
      .limit(50),
  ]);
  const v = row.visitor;
  return {
    visitor: {
      id: v.id,
      name: v.name,
      company: v.company,
      inviteId: v.inviteId,
      demo: !!row.demo,
      lastSeen: v.lastSeen.toISOString(),
    },
    items: inbox.items,
    progress: inboxProgressOf(inbox.items),
    inboxZeroAt: inbox.inboxZeroAt,
    events: events.map((e) => ({ at: e.createdAt.toISOString(), type: e.type, data: e.data })),
  };
}

export type InboxRow = {
  visitorId: string;
  name: string;
  company: string | null;
  inviteId: string | null;
  demo: boolean;
  lastSeen: Date;
  inboxZeroAt: Date | null;
  items: InboxItem[];
};

/** Everyone who has an inbox, most recently seen first, with their items. */
export async function listInboxes(limit = 60): Promise<InboxRow[]> {
  const db = await getDb();
  const owners = await db
    .selectDistinct({ id: schema.inboxItems.visitorId })
    .from(schema.inboxItems);
  if (!owners.length) return [];
  const people = await db
    .select({ visitor: schema.visitors, demo: schema.invites.demo })
    .from(schema.visitors)
    .leftJoin(schema.invites, eq(schema.invites.id, schema.visitors.inviteId))
    .where(inArray(schema.visitors.id, owners.map((o) => o.id)))
    .orderBy(desc(schema.visitors.lastSeen))
    .limit(limit);
  const ids = people.map((p) => p.visitor.id);
  const items = ids.length
    ? await db
        .select()
        .from(schema.inboxItems)
        .where(inArray(schema.inboxItems.visitorId, ids))
        .orderBy(asc(schema.inboxItems.position), asc(schema.inboxItems.createdAt))
    : [];
  const by = new Map<string, InboxItem[]>();
  for (const r of items) {
    const item: InboxItem = {
      id: r.id,
      slug: r.slug,
      title: r.title,
      preview: r.preview,
      kind: r.kind as InboxItem["kind"],
      status: r.status as InboxItem["status"],
      position: r.position,
      reason: r.reason,
      body: r.body,
      source: r.source as InboxItem["source"],
      createdAt: r.createdAt.toISOString(),
      openedAt: r.openedAt?.toISOString() ?? null,
      completedAt: r.completedAt?.toISOString() ?? null,
    };
    by.set(r.visitorId, [...(by.get(r.visitorId) ?? []), item]);
  }
  return people.map((p) => ({
    visitorId: p.visitor.id,
    name: p.visitor.name,
    company: p.visitor.company,
    inviteId: p.visitor.inviteId,
    demo: !!p.demo,
    lastSeen: p.visitor.lastSeen,
    inboxZeroAt: p.visitor.inboxZeroAt,
    items: by.get(p.visitor.id) ?? [],
  }));
}
