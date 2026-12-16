/* Inbox progress as plain math, shared by the report, the agent API and
   /admin (and unit-tested): dismissed items don't count toward the total,
   so "2 of 3 done" reads the way the visitor's inbox does. No database
   here, so it runs anywhere. */

export const INBOX_EVENTS = ["item_opened", "item_completed", "item_added", "item_dismissed", "inbox_zero"] as const;

export type ProgressInput = { status: string; kind: string };
export type InboxProgress = { done: number; total: number; added: number };

export function inboxProgressOf(items: ProgressInput[]): InboxProgress {
  return {
    done: items.filter((i) => i.status === "done").length,
    total: items.filter((i) => i.status !== "dismissed").length,
    added: items.filter((i) => i.kind === "added").length,
  };
}

/** "2 of 3 done", or "No inbox yet" before their first visit to Home. */
export function progressLabel(p: InboxProgress | null | undefined) {
  if (!p || p.total === 0) return "No inbox yet";
  return `${p.done} of ${p.total} done`;
}
