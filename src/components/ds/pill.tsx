import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

import { withArrows } from "./arrow-text";

export type PillVariant = "status-dot" | "solid" | "outline" | "secondary";
export type PillTone = "success" | "info" | "warning" | "danger" | "neutral" | "primary" | "plum" | "teal" | "cobalt" | "clay";
export type PillSize = "md" | "sm";

const STATUS_DOT_TONES: Record<
  string,
  { container: string; dot: string; text: string }
> = {
  success: {
    container: "bg-pill-success",
    dot: "bg-pill-success-dot",
    text: "text-pill-success-ink",
  },
  info: {
    container: "bg-pill-info",
    dot: "bg-pill-info-dot",
    text: "text-pill-info-ink",
  },
  warning: {
    container: "bg-pill-warning",
    dot: "bg-pill-warning-dot",
    text: "text-pill-warning-ink",
  },
  neutral: {
    container: "bg-pill-neutral",
    dot: "bg-pill-neutral-dot",
    text: "text-pill-neutral-ink",
  },
  danger: {
    container: "bg-pill-danger",
    dot: "bg-pill-danger-dot",
    text: "text-pill-danger-ink",
  },
  /* Category tags (no status meaning). */
  plum: { container: "bg-tag-plum", dot: "bg-tag-plum-ink", text: "text-tag-plum-ink" },
  teal: { container: "bg-tag-teal", dot: "bg-tag-teal-ink", text: "text-tag-teal-ink" },
  cobalt: { container: "bg-tag-cobalt", dot: "bg-tag-cobalt-ink", text: "text-tag-cobalt-ink" },
  clay: { container: "bg-tag-clay", dot: "bg-tag-clay-ink", text: "text-tag-clay-ink" },
  primary: {
    container: "bg-primary",
    dot: "bg-primary-foreground",
    text: "text-primary-foreground",
  },
};

const ROUND_BASE =
  "focus:ring-ring inline-flex shrink-0 items-center font-semibold tabular-nums whitespace-nowrap transition-colors focus:ring-2 focus:ring-offset-2 focus:outline-none rounded-full";

const ROUND_SIZES: Record<PillSize, string> = {
  md: "h-6 gap-1.5 px-2.5 text-[12px] leading-none",
  sm: "h-5 gap-1 px-2 text-[11px] leading-none",
};

const SOLID_TONES: Record<string, string> = {
  primary: "bg-primary text-primary-foreground hover:bg-primary/80 border-transparent",
  success: "bg-success text-success-foreground border-transparent",
  info: "bg-info text-info-foreground border-transparent",
  warning: "bg-warning text-warning-foreground border-transparent",
  danger: "bg-danger text-danger-foreground border-transparent",
};

export interface PillProps {
  variant?: PillVariant;
  tone?: PillTone;
  size?: PillSize;
  icon?: ReactNode;
  dot?: boolean;
  className?: string;
  children?: ReactNode;
}

export function Pill({
  variant = "solid",
  tone,
  size = "md",
  icon,
  dot = false,
  className,
  children,
}: PillProps) {
  if (variant === "status-dot") {
    const t = STATUS_DOT_TONES[tone ?? "neutral"] ?? STATUS_DOT_TONES.neutral;
    return (
      <div
        className={cn(
          ROUND_BASE,
          ROUND_SIZES[size],
          "max-w-full min-w-0",
          t.container,
          className,
        )}
      >
        {icon ? (
          <span className={cn("flex shrink-0 items-center", t.text)}>
            {icon}
          </span>
        ) : dot ? (
          <span className={cn("h-1.5 w-1.5 flex-shrink-0 rounded-full", t.dot)} />
        ) : null}

        <span
          className={cn("truncate leading-4 tracking-normal", t.text)}
        >
          {withArrows(children)}
        </span>
      </div>
    );
  }

  const toneClasses =
    variant === "outline"
      ? "border-border bg-background text-foreground border"
      : variant === "secondary"
        ? "bg-secondary text-secondary-foreground hover:bg-secondary/80 border-transparent"
        : (SOLID_TONES[tone ?? "primary"] ?? SOLID_TONES.primary);

  return (
    <div className={cn(ROUND_BASE, ROUND_SIZES[size], toneClasses, className)}>
      {withArrows(children)}
    </div>
  );
}
