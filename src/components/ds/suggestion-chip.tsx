"use client";

import { ChatCircle } from "@phosphor-icons/react";

import { cn } from "@/lib/utils";

import { chipVariants } from "./buttons";

/** A suggested question or prompt: the chat's chip, used wherever the
 *  visitor can pick something to ask (the thread's follow-ups, the project
 *  view ideas). The full label shows, wrapping if it must. */
export function SuggestionChip({
  label,
  onSelect,
  className,
}: {
  label: string;
  onSelect: () => void;
  className?: string;
}) {
  return (
    <button type="button" onClick={onSelect} className={cn(chipVariants({ kind: "suggestion" }), className)}>
      <ChatCircle className="text-muted-foreground" aria-hidden />
      <span className="min-w-0">{label}</span>
    </button>
  );
}
