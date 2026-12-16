"use client";

import { Check, X } from "@phosphor-icons/react";

import { useConversation } from "@/components/chat/chat-provider";
import { IconButton } from "@/components/ds/buttons";
import { pressableVariants } from "@/components/ds/interactive";
import { Pill } from "@/components/ds/pill";
import { isLive, progress, REACH_OUT, type InboxItem } from "@/lib/inbox-types";
import { cn } from "@/lib/utils";

/** The visitor's inbox: how far along they are, then each item with its
 *  state (a dot when unread, a ring once opened, a check when done). An item
 *  the agent just added glows once. Reach out can't be dismissed. */
export function InboxList({ onOpen, className }: { onOpen: (id: string) => void; className?: string }) {
  const { inbox, activeItem, dismissItem, addedItemId, loadingItemId, celebration } = useConversation();
  const { done, total } = progress(inbox.items);
  const items = inbox.items.filter((i) => i.status !== "dismissed");
  return (
    <nav aria-label="Inbox" className={cn("flex min-h-0 flex-col", className)}>
      <div className="flex flex-col gap-3 px-5 pt-6 pb-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="kit-h3">Inbox</h2>
          <span className="kit-small text-muted-foreground tabular-nums" aria-live="polite">
            {inbox.inboxZeroAt ? "Inbox zero" : `${done} of ${total} done`}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Inbox progress"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
          className="bg-muted h-1 overflow-hidden rounded-full"
        >
          <div
            className="bg-primary h-full rounded-full transition-[width] duration-(--dur-slow) ease-(--ease) motion-reduce:transition-none"
            style={{ width: `${total ? (done / total) * 100 : 0}%` }}
          />
        </div>
      </div>
      <ul className="quiet-scroll flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 pb-4">
        {items.map((item) => (
          <Row
            key={item.id}
            item={item}
            active={item.id === activeItem?.id}
            loading={item.id === loadingItemId}
            added={item.id === addedItemId}
            justDone={celebration?.itemId === item.id}
            onOpen={() => onOpen(item.id)}
            onDismiss={() => void dismissItem(item.id)}
          />
        ))}
      </ul>
    </nav>
  );
}

function Row({
  item,
  active,
  loading,
  added,
  justDone,
  onOpen,
  onDismiss,
}: {
  item: InboxItem;
  active: boolean;
  loading: boolean;
  added: boolean;
  justDone: boolean;
  onOpen: () => void;
  onDismiss: () => void;
}) {
  const unread = item.status === "unread";
  const done = item.status === "done";
  const canDismiss = isLive(item) && item.slug !== REACH_OUT;
  return (
    <li className={cn("group relative rounded-md", added && "anim-added")}>
      <button
        type="button"
        onClick={onOpen}
        aria-current={active ? "true" : undefined}
        aria-busy={loading || undefined}
        className={cn(
          pressableVariants({ surface: "row" }),
          "flex w-full items-start gap-3 rounded-md py-3 pr-9 pl-3",
          active && "bg-ui-hover",
        )}
      >
        <StatusMark status={item.status} justDone={justDone} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex min-w-0 items-center gap-2">
            <span
              className={cn(
                "truncate text-[14px] leading-5",
                unread ? "text-foreground font-semibold" : "font-medium",
                done ? "text-muted-foreground" : "text-foreground",
                loading && "text-shimmer",
              )}
            >
              {item.title}
            </span>
            {item.kind === "added" && unread ? (
              <Pill variant="status-dot" tone="plum" size="sm">
                New
              </Pill>
            ) : null}
          </span>
          <span className="text-muted-foreground line-clamp-2 text-[13px] leading-[18px] text-pretty">{item.preview}</span>
        </span>
      </button>
      {canDismiss ? (
        <IconButton
          size="24"
          aria-label={`Dismiss ${item.title}`}
          onClick={onDismiss}
          className="absolute top-2.5 right-2 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 max-md:opacity-100"
        >
          <X aria-hidden />
        </IconButton>
      ) : null}
    </li>
  );
}

function StatusMark({ status, justDone }: { status: InboxItem["status"]; justDone: boolean }) {
  return (
    <span className="flex h-5 w-4 shrink-0 items-center justify-center">
      {status === "done" ? (
        <Check weight="bold" aria-hidden className={cn("text-muted-foreground size-4", justDone && "anim-pop-in text-foreground")} />
      ) : status === "unread" ? (
        <span aria-hidden className="bg-primary size-2 rounded-full" />
      ) : (
        <span aria-hidden className="border-primary/50 size-2 rounded-full border-[1.5px]" />
      )}
      <span className="sr-only">{status === "open" ? "opened" : status}</span>
    </span>
  );
}
