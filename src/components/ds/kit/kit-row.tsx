"use client";

import type { ReactNode } from "react";
import { CaretRight } from "@phosphor-icons/react";

import { pressableVariants } from "@/components/ds/interactive";
import { Pill } from "@/components/ds/pill";
import { cn } from "@/lib/utils";

export const KIT_TITLE = "text-foreground text-[14px] leading-[22px] font-semibold";

export const KIT_BODY = "text-muted-foreground text-[14px] leading-[22px] font-medium";

export const KIT_ROWS = "border-border/60 divide-border/60 divide-y border-y";

/** A pressable row's states, from the design system (ds/interactive.ts). */
export const KIT_ROW_HOVER = cn(pressableVariants({ surface: "row" }), "duration-200 ease-[cubic-bezier(0.4,0,0.2,1)]");

export const KIT_CARET =
  "text-placeholder-foreground group-hover/kit:text-muted-foreground size-4 shrink-0 transition-colors";

const BAR_W = 3;
const BAR_GAP = 2.5;
const RANK_BARS = [7, 10, 13] as const;
const GLYPH_W = RANK_BARS.length * BAR_W + (RANK_BARS.length - 1) * BAR_GAP;
const GLYPH_H = Math.max(...RANK_BARS);

export type KitRank = 1 | 2 | 3;

export function RankGlyph({
  rank,
  className,
}: {

  rank: KitRank | number;
  className?: string;
}) {
  const solid = Math.max(1, RANK_BARS.length - rank + 1);
  return (
    <span
      className={cn("text-foreground flex shrink-0 items-center justify-center", className)}
      aria-hidden
    >
      <svg
        width={GLYPH_W}
        height={GLYPH_H}
        viewBox={`0 0 ${GLYPH_W} ${GLYPH_H}`}
        fill="currentColor"
      >
        {RANK_BARS.map((h, i) => (
          <rect
            key={h}
            x={i * (BAR_W + BAR_GAP)}
            y={GLYPH_H - h}
            width={BAR_W}
            height={h}
            rx={BAR_W / 2}
            opacity={i < solid ? 0.85 : 0.16}
          />
        ))}
      </svg>
    </span>
  );
}

export type KitDensity = "rich" | "compact";

export type KitType = { label: ReactNode; icon?: ReactNode };

export function KitTypePill({ type }: { type: KitType }) {
  return (
    <Pill variant="status-dot" tone="neutral" icon={type.icon}>
      {type.label}
    </Pill>
  );
}

export function KitRow({
  density = "rich",
  title,
  body,
  rank,
  glyph,
  type,
  meta,
  onOpen,
  as,
  className,
}: {
  density?: KitDensity;
  title: ReactNode;

  body?: ReactNode;

  rank?: KitRank | number;

  glyph?: ReactNode;

  type?: KitType;

  meta?: ReactNode;

  onOpen?: () => void;

  as?: "div" | "li";
  className?: string;
}) {
  const Comp = onOpen ? "button" : (as ?? "div");
  const pressable = onOpen ? KIT_ROW_HOVER : undefined;
  const mark = glyph ?? (rank ? <RankGlyph rank={rank} /> : null);

  if (density === "compact") {
    return (
      <Comp
        type={onOpen ? "button" : undefined}
        onClick={onOpen}
        className={cn(
          "group/kit flex min-h-12 w-full min-w-0 items-center gap-2 px-2 py-2.5 text-left",
          pressable,
          className,
        )}
      >
        <span className="flex min-w-0 flex-1 items-baseline gap-2">
          <span className="text-foreground shrink-0 text-[14px] leading-5 font-medium">
            {title}
          </span>
          {body ? (
            <>

              <span className="bg-border/70 h-3 w-px shrink-0 self-center" />
              <span className="text-muted-foreground min-w-0 flex-1 truncate text-[14px] leading-5">
                {body}
              </span>
            </>
          ) : null}
        </span>
        {meta}
        {type ? (

          <span className="ml-2 flex shrink-0">
            <KitTypePill type={type} />
          </span>
        ) : null}
        {onOpen ? <CaretRight className={KIT_CARET} aria-hidden /> : null}
      </Comp>
    );
  }

  return (
    <Comp
      type={onOpen ? "button" : undefined}
      onClick={onOpen}
      className={cn(
        "group/kit flex w-full min-w-0 items-start gap-3 px-2 py-6 text-left",
        pressable,
        className,
      )}
    >
      {mark ? (

        <span className="flex h-[22px] w-4 shrink-0 items-center justify-center">
          {mark}
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className={cn(KIT_TITLE, "block")}>{title}</span>
        {body ? <span className={cn(KIT_BODY, "mt-2 block")}>{body}</span> : null}
        {type ? (

          <span className="mt-4 flex">
            <KitTypePill type={type} />
          </span>
        ) : null}
      </span>
      {meta}
      {onOpen ? <CaretRight className={cn(KIT_CARET, "mt-[3px]")} aria-hidden /> : null}
    </Comp>
  );
}
