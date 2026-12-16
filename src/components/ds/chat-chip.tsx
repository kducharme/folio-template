"use client";

import type { ReactNode, Ref } from "react";

import { Tooltip, TooltipBody, TooltipTitle } from "@/components/ds/tooltip";
import { cn } from "@/lib/utils";
import { SECTION_LABEL } from "@/components/ds/section-label";

import { chipVariants } from "./interactive";

export type ChatChipSize = "sm" | "md";

export interface ChatChipProps {

  children: ReactNode;

  icon?: ReactNode;

  detail?: ReactNode;

  detailTitle?: ReactNode;

  onSelect?: () => void;
  disabled?: boolean;

  size?: ChatChipSize;

  delayMs?: number;

  selected?: boolean;

  count?: number;

  ariaLabel?: string;
  className?: string;
  ref?: Ref<HTMLButtonElement>;
}

const SIZES: Record<ChatChipSize, string> = {
  md: "gap-1.5 px-3 py-1.5 text-[13px] leading-5 [&_svg]:size-3.5",
  sm: "gap-1 px-2.5 py-1 text-[12px] leading-4 [&_svg]:size-3",
};

export function ChatChip({
  children,
  icon,
  detail,
  detailTitle,
  onSelect,
  disabled,
  selected,
  count,
  size = "md",
  delayMs,
  ariaLabel,
  className,
  ref,
}: ChatChipProps) {

  const chip = (
    <button
      ref={ref}
      type="button"
      disabled={disabled}
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={
        ariaLabel ??
        (typeof children === "string" && typeof detail === "string"
          ? `${children}. ${detail}`
          : undefined)
      }
      style={delayMs ? { animationDelay: `${delayMs}ms` } : undefined}
      className={cn(
        chipVariants({ kind: "pill" }),
        selected &&
          "border-foreground bg-foreground text-background on-hover:bg-foreground on-hover:border-foreground on-press:bg-foreground disabled:opacity-100",
        SIZES[size],
        delayMs !== undefined && "motion-safe:anim-pull-up",
        className,
      )}
    >
      {icon ? (
        <span className="text-muted-foreground shrink-0" aria-hidden>
          {icon}
        </span>
      ) : null}
      <span className="min-w-0 truncate">{children}</span>
      {count !== undefined ? (
        <span
          className={cn(
            "shrink-0 tabular-nums",
            selected ? "text-background/70" : "text-muted-foreground",
          )}
        >
          {count}
        </span>
      ) : null}
    </button>
  );

  if (!detail) return chip;

  return (
    <Tooltip
      variant="rich"
      side="top"
      align="start"
      content={
        <>
          <TooltipTitle>{detailTitle ?? children}</TooltipTitle>
          <TooltipBody>{detail}</TooltipBody>
        </>
      }
    >
      {chip}
    </Tooltip>
  );
}

export interface ChatChipRowProps {

  children: ReactNode;

  label?: ReactNode;

  icon?: ReactNode;
  className?: string;
}

export function ChatChipRow({ children, label, icon, className }: ChatChipRowProps) {

  return (
    <div className={cn("min-w-0", className)}>
      {label ? (

        <div className={cn(SECTION_LABEL, "mb-1.5 flex min-w-0 items-center gap-1.5 [&_svg]:size-3.5")}>
          {icon}
          {label}
        </div>
      ) : null}
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        {children}
      </div>
    </div>
  );
}
