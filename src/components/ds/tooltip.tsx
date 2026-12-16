"use client";

import { useState, type ReactNode } from "react";
import {
  Tooltip as TooltipRoot,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export interface TooltipProps {

  content: ReactNode;

  children: ReactNode;
  variant?: "label" | "rich";
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  sideOffset?: number;
  delayDuration?: number;

  className?: string;

  disableHoverableContent?: boolean;
  /** Keep the trigger but never show the tooltip (the same element either
   *  way, so toggling this never remounts what it wraps). */
  disabled?: boolean;
}

const SURFACE = "bg-foreground text-background border-transparent shadow-md";

const VARIANTS = {
  label: "rounded-md px-2 py-1 text-left text-[12px] leading-4 font-medium",
  rich: "flex max-w-[280px] flex-col items-start gap-1 rounded-md p-3 text-left",
} as const;

export function Tooltip({
  content,
  children,
  variant = "label",
  side = "top",
  align = "center",
  sideOffset = 6,
  delayDuration = 200,
  className,
  disableHoverableContent = true,
  disabled = false,
}: TooltipProps) {
  /* Always controlled, so toggling `disabled` never flips Radix between
     controlled and uncontrolled. */
  const [open, setOpen] = useState(false);
  return (
    <TooltipProvider
      delayDuration={delayDuration}
      disableHoverableContent={disableHoverableContent}
    >
      <TooltipRoot open={!disabled && open} onOpenChange={setOpen}>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent
          side={side}
          align={align}
          sideOffset={sideOffset}

          collisionPadding={12}
          className={cn(SURFACE, VARIANTS[variant], className)}

          data-tooltip={variant}
        >
          {content}
        </TooltipContent>
      </TooltipRoot>
    </TooltipProvider>
  );
}

export function TooltipTitle({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "text-background w-full text-left text-[13px] leading-4 font-semibold",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function TooltipBody({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(

        "text-background/85 w-full text-left text-[13px] leading-[1.5] font-normal",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function TooltipMeta({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "text-background font-display mt-0.5 w-full text-left text-[14px] leading-5 font-medium",
        className,
      )}
    >
      {children}
    </span>
  );
}
