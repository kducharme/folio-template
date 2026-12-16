"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Brain, X } from "@phosphor-icons/react";

import { IconButton, linkVariants } from "@/components/ds/buttons";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

import { useConversation } from "./chat-provider";

/* ── The first memory ─────────────────────────────────────────────────────────
   The first time the agent saves a memory for a visitor, it explains itself
   once, pointing at where the machinery lives: the Agent row in the rail
   lights up, and the note opens beside it with a way into Agent → Memory.
   On phones (no rail in view) the same note floats at the top right.
   ─────────────────────────────────────────────────────────────────────────── */

function Note({ note, onDismiss, ownerFirstName }: { note: string; onDismiss: () => void; ownerFirstName: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="bg-accent-tint text-primary flex size-8 shrink-0 items-center justify-center rounded-md">
        <Brain className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="body-sm-semibold">I just saved my first memory</p>
        <p className="kit-p text-muted-foreground mt-1">
          {ownerFirstName} built me to remember what people ask and care about, so they can see what&apos;s
          landing and keep improving how I answer. What you share stays between you and them.
        </p>
        <p className="kit-small text-foreground bg-muted mt-3 rounded-md px-2.5 py-2">&ldquo;{note}&rdquo;</p>
        <Link
          href="/agent/memory"
          onClick={onDismiss}
          className={cn(linkVariants({ tone: "primary" }), "kit-small mt-3 inline-flex items-center gap-1")}
        >
          See how my memory works <ArrowRight className="size-3" aria-hidden />
        </Link>
      </div>
      <IconButton size="28" onClick={onDismiss} aria-label="Dismiss" className="-mt-1 -mr-1">
        <X className="size-4" aria-hidden />
      </IconButton>
    </div>
  );
}

/** Wraps the rail's Agent row: highlights it and anchors the note to it. */
export function MemoryIntroAnchor({ children }: { children: ReactNode }) {
  const { memoryIntro, dismissMemoryIntro, designer } = useConversation();
  const open = Boolean(memoryIntro);
  return (
    <Popover open={open} onOpenChange={(o) => !o && dismissMemoryIntro()}>
      <PopoverAnchor asChild>
        <div
          className={cn(
            "rounded-md transition-shadow duration-(--dur-med)",
            open && "bg-accent-tint ring-primary/40 ring-2 [&_a]:text-primary",
          )}
        >
          {children}
        </div>
      </PopoverAnchor>
      {memoryIntro ? (
        <PopoverContent
          side="right"
          align="start"
          sideOffset={12}
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="bg-card hidden w-[340px] rounded-md border p-4 shadow-(--panel-shadow) md:block"
        >
          <Note note={memoryIntro.note} onDismiss={dismissMemoryIntro} ownerFirstName={designer.firstName} />
        </PopoverContent>
      ) : null}
    </Popover>
  );
}

/** Phones only: the rail is a closed sheet, so the note floats instead. */
export function MemoryIntro() {
  const { memoryIntro, dismissMemoryIntro, designer } = useConversation();
  if (!memoryIntro) return null;
  return (
    <aside
      role="status"
      aria-label="About my memory"
      className="bg-card anim-settle-in fixed top-16 right-4 z-50 w-[min(360px,calc(100vw-32px))] rounded-md border p-4 shadow-(--panel-shadow) md:hidden"
    >
      <Note note={memoryIntro.note} onDismiss={dismissMemoryIntro} ownerFirstName={designer.firstName} />
    </aside>
  );
}
