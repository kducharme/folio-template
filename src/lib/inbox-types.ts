/* The inbox's shapes, safe to import anywhere (lib/inbox is server-only). */

export type InboxStatus = "unread" | "open" | "done" | "dismissed";

export type InboxItem = {
  id: string;
  slug: string;
  title: string;
  preview: string;
  kind: "default" | "added";
  status: InboxStatus;
  position: number;
  reason: string | null;
  /** What the item should cover, from the research package (a brief for the
   *  agent, never shown). */
  body: string | null;
  /** default · research (the package's inbox plan) · agent · admin */
  source: "default" | "research" | "agent" | "admin";
  createdAt: string;
  openedAt: string | null;
  completedAt: string | null;
};

export type InboxState = { items: InboxItem[]; inboxZeroAt: string | null };

export type MoveResult = InboxState & {
  /** The item the move was about, after it. */
  item: InboxItem | null;
  /** True only on the move that reached inbox zero. */
  reachedZero: boolean;
  next: InboxItem | null;
  /** Why nothing changed, when nothing did. */
  note?: string;
};

/* Every inbox opens with the same three items, in this order (lib/inbox
   plannedItems): the introduction, the company-specific case, and reach out. */
export const INTRO = "intro";
export const REACH_OUT = "reach-out";

/** The company-specific item's slug: why-<company>, or "why" without one
 *  (also every inbox written before company slugs). */
export function whySlug(company: string | null | undefined) {
  const key = (company ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36)
    .replace(/-+$/, "");
  return key ? `why-${key}` : "why";
}

export const isWhy = (slug: string) => slug === "why" || slug.startsWith("why-");

export const isLive = (i: Pick<InboxItem, "status">) => i.status === "unread" || i.status === "open";

/** Where to go after an item: the next unread in order, then anything still
 *  open, so Reach out comes last on its own. */
export function nextItem(items: InboxItem[], after?: string) {
  const rest = items.filter((i) => i.id !== after);
  return rest.find((i) => i.status === "unread") ?? rest.find((i) => i.status === "open") ?? null;
}

/** Where a visitor lands: the item they were last in, if it's still open,
 *  else the next one to do, else the first. */
export function landingItem(items: InboxItem[]) {
  const open = items
    .filter((i) => i.status === "open" && i.openedAt)
    .sort((a, b) => (b.openedAt ?? "").localeCompare(a.openedAt ?? ""))[0];
  return open ?? nextItem(items) ?? items[0] ?? null;
}

/** Done out of everything that counts (dismissed items don't). */
export function progress(items: InboxItem[]) {
  const counted = items.filter((i) => i.status !== "dismissed");
  return { done: counted.filter((i) => i.status === "done").length, total: counted.length };
}
