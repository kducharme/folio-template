"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { ArrowLeft, Check } from "@phosphor-icons/react";

import { useConversation } from "@/components/chat/chat-provider";
import { Conversation } from "@/components/chat/conversation";
import { Button, IconButton } from "@/components/ds/buttons";
import { isLive, REACH_OUT, type InboxItem } from "@/lib/inbox-types";
import { cn } from "@/lib/utils";

import { InboxList } from "./inbox-list";
import { InboxZero, type ContactLink } from "./inbox-zero";

/** How long "Up next" waits before moving on. */
const ADVANCE_MS = 2400;

/* ── Home: the inbox ──────────────────────────────────────────────────────────
   The list on the left and the open item's conversation beside it. On a
   phone it's one or the other: the list first, an item full screen with a
   way back. Finishing an item (the agent decides, or "Mark done") checks it
   off, says what's next, and moves there after a short pause unless they'd
   rather stay; finishing the last one is inbox zero. In Reach out, opening a
   contact link finishes it.
   ─────────────────────────────────────────────────────────────────────────── */
export function InboxHome({ contact }: { contact: ContactLink[] }) {
  const { activeItem, celebration, clearCelebration, openItem, markDone, panel } = useConversation();
  const [view, setView] = useState<"list" | "thread">("list");

  const open = (id: string) => {
    void openItem(id);
    setView("thread");
  };

  /* After a finish, on to the next item (inbox zero has its own moment). */
  useEffect(() => {
    if (!celebration || celebration.zero || !celebration.next) return;
    const next = celebration.next;
    const t = setTimeout(() => {
      clearCelebration();
      void openItem(next.id);
    }, ADVANCE_MS);
    return () => clearTimeout(t);
  }, [celebration, clearCelebration, openItem]);

  const onLinkCapture = (e: MouseEvent) => {
    const href = (e.target as HTMLElement).closest("a")?.getAttribute("href") ?? "";
    if (activeItem?.slug === REACH_OUT && isLive(activeItem) && /linkedin\.com|^mailto:|cal\.com|calendly\.com/.test(href)) {
      void markDone(activeItem.id);
    }
  };

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <InboxList
        onOpen={open}
        className={cn(
          "w-full md:w-[300px] md:shrink-0 md:border-r",
          view === "thread" && "max-md:hidden",
          panel && "md:hidden 2xl:flex",
        )}
      />
      <div onClickCapture={onLinkCapture} className={cn("flex min-h-0 min-w-0 flex-1", view === "list" && "max-md:hidden")}>
        <Conversation key={activeItem?.id ?? "none"} header={<ItemHeader item={activeItem} onBack={() => setView("list")} />} />
      </div>
      {celebration?.zero ? (
        <InboxZero
          key={celebration.key}
          contact={contact}
          onClose={clearCelebration}
          onReachOut={() => {
            clearCelebration();
            setView("thread");
          }}
        />
      ) : null}
    </div>
  );
}

function ItemHeader({ item, onBack }: { item: InboxItem | null; onBack: () => void }) {
  const { markDone, celebration, clearCelebration } = useConversation();
  if (!item) return null;
  const upNext = celebration && celebration.itemId === item.id && !celebration.zero ? celebration.next : null;
  return (
    <header className="relative flex shrink-0 flex-col border-b">
      <div className="flex h-12 items-center gap-2 pr-3 pl-4 md:pl-6">
        <IconButton aria-label="Back to your inbox" className="-ml-2 md:hidden" onClick={onBack}>
          <ArrowLeft aria-hidden />
        </IconButton>
        <h1 className="body-sm-semibold min-w-0 flex-1 truncate">{item.title}</h1>
        {item.status === "done" ? (
          <span className="text-muted-foreground inline-flex items-center gap-1.5 px-2 text-[13px] font-medium">
            <Check weight="bold" aria-hidden className={cn("size-4", upNext && "anim-pop-in text-foreground")} />
            Done
          </span>
        ) : isLive(item) ? (
          <Button variant="secondary" size="sm" onClick={() => void markDone(item.id)}>
            <Check aria-hidden />
            Mark done
          </Button>
        ) : null}
      </div>
      {upNext ? (
        <div
          role="status"
          className="anim-settle-in bg-recessed-background flex items-center gap-3 border-t px-4 py-2 md:px-6"
          style={{ ["--advance-ms" as string]: `${ADVANCE_MS}ms` }}
        >
          <p className="min-w-0 flex-1 truncate text-[13px] leading-5">
            <span className="font-semibold">Nice, that&apos;s done.</span>{" "}
            <span className="text-muted-foreground">Up next: {upNext.title}</span>
          </p>
          <Button variant="ghost" size="xs" onClick={clearCelebration}>
            Stay here
          </Button>
          <span aria-hidden className="bg-primary/70 anim-fill-x absolute bottom-0 left-0 h-0.5 w-full" />
        </div>
      ) : null}
    </header>
  );
}
