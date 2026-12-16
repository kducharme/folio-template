"use client";

import type { ReactNode } from "react";

import { SectionLabel } from "@/components/ds/section-label";
import { Sparkbars } from "@/components/ds/sparkbars";
import { Sparkline } from "@/components/ds/sparkline";
import { cn } from "@/lib/utils";

import { KIT_BODY } from "./kit-row";

export function KitStat({
  label,
  value,
  insight,
  spark,
  bars,
  sparkFormat,
  sparkLabels,
  className,
}: {
  label: ReactNode;

  value: ReactNode;

  insight?: ReactNode;

  spark?: number[];

  bars?: number[];
  sparkFormat?: (v: number) => string;
  sparkLabels?: string[];
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col", className)}>
      {/* One line, always: a long label truncates rather than wrapping. */}
      <SectionLabel className="truncate">{label}</SectionLabel>
      <div className="font-display text-foreground mt-2 text-[22px] leading-7 font-medium tabular-nums">
        {value}
      </div>
      {insight ? <p className={cn(KIT_BODY, "mt-1 truncate")}>{insight}</p> : null}
      {bars ? (
        <Sparkbars data={bars} className="mt-3 h-8 w-full max-w-[160px]" />
      ) : spark ? (
        <Sparkline
          data={spark}
          variant="area"
          formatValue={sparkFormat}
          pointLabels={sparkLabels}
          className="text-muted-foreground/70 mt-3 h-8 w-full max-w-[160px]"
        />
      ) : null}
    </div>
  );
}

export function KitStats({
  children,
  count,
  className,
}: {
  children: ReactNode;

  count: number;
  className?: string;
}) {
  /* Three across from a narrower width than four, so a trio of stats stays
     on one row in a chat column. Every column has 16px on both sides, and
     the grid pulls 16px into the block's own padding, so text sits 16px from
     each divider and 16px from the block's edges, at any column count. */
  const cols =
    count >= 4
      ? "@xl:grid-cols-4 @xl:[&>*:nth-child(n+2)]:border-l"
      : count === 3
        ? "@md:grid-cols-3 @md:[&>*:nth-child(n+2)]:border-l"
        : "@xl:[&>*:nth-child(n+2)]:border-l";
  return (
    <div className={cn("@container min-w-0", className)}>
      <div
        className={cn(
          "border-border/60 -mx-4 grid grid-cols-2 gap-y-6 border-y py-6",
          "[&>*]:border-border/60 [&>*]:px-4 [&>*:nth-child(2n)]:border-l",
          cols,
        )}
      >
        {children}
      </div>
    </div>
  );
}
