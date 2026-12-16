"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight, ChatCircle, EnvelopeSimple } from "@phosphor-icons/react";

import { buttonVariants } from "@/components/ds/buttons";
import { track } from "@/lib/track-client";
import { cn } from "@/lib/utils";

import { useBlockHost } from "./block-host";
import type { BlockAction } from "./schema";

/* 32px tall for one line; a long label (a suggested question in the narrow
   side chat) grows to two lines, left-aligned, instead of squeezing. */
const PRIMARY = buttonVariants({ variant: "primary", wrap: true });
const ACTION = buttonVariants({ variant: "secondary", wrap: true });

export function ActionButton({
  action,
  primary = false,
  className,
}: {
  action: BlockAction;
  /** The card's one main action; everything else is secondary. */
  primary?: boolean;
  className?: string;
}) {
  const host = useBlockHost();
  const base = primary ? PRIMARY : ACTION;
  if (action.type === "link" && action.href) {
    const external = !action.href.startsWith("/");
    const onClick = () => track("link_clicked", { href: action.href, label: action.label });
    /* An email opens the mail app in place; no blank tab behind it. */
    if (action.href.startsWith("mailto:")) {
      return (
        <a href={action.href} onClick={onClick} className={cn(base, className)}>
          {action.label}
          <EnvelopeSimple aria-hidden />
        </a>
      );
    }
    return external ? (
      <a href={action.href} target="_blank" rel="noreferrer" onClick={onClick} className={cn(base, className)}>
        {action.label}
        <ArrowUpRight aria-hidden />
      </a>
    ) : (
      <Link href={action.href} onClick={onClick} className={cn(base, className)}>
        {action.label}
        <ArrowRight aria-hidden />
      </Link>
    );
  }
  const prompt = action.prompt ?? action.label;
  return (
    <button
      type="button"
      disabled={!host.sendPrompt}
      onClick={() => {
        track("chip_clicked", { label: action.label, prompt });
        host.sendPrompt?.(prompt);
      }}
      className={cn(base, className)}
    >
      <ChatCircle aria-hidden />
      {action.label}
    </button>
  );
}

export function ActionRow({
  actions,
  primaryFirst = false,
  className,
}: {
  actions: BlockAction[];
  /** Draw the first action as the primary button (cards). */
  primaryFirst?: boolean;
  className?: string;
}) {
  if (!actions.length) return null;
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {actions.map((a, i) => (
        <ActionButton key={`${a.type}:${a.label}`} action={a} primary={primaryFirst && i === 0} />
      ))}
    </div>
  );
}
