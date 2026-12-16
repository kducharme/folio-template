"use client";

import { withArrows } from "@/components/ds/arrow-text";
import { useState } from "react";
import { ArrowRight, CaretLeft, CaretRight } from "@phosphor-icons/react";

import { Button, IconButton, pressableVariants } from "@/components/ds/buttons";
import { KIT_BODY, KIT_TITLE } from "@/components/ds/kit/kit-row";
import { track } from "@/lib/track-client";
import { cn } from "@/lib/utils";

import { badgesOf, CardHead } from "./card-head";
import { RoleNote } from "./role-note";
import type { BlockOf } from "./schema";

/* A teased edge slides its inset as the deck steps, on the deck's clock. */
const EDGE_BUTTON = cn(pressableVariants({ surface: "edge" }), "absolute inset-x-0 transition-all duration-(--dur-med) ease-(--ease)");

/* ── A deck of projects ───────────────────────────────────────────────────────
   One card open at a time; the others sit collapsed behind it as a stack of
   edges, in order: earlier projects peek out above the card, later ones
   below (up to two each side). An edge is clickable and steps toward its
   project; the arrows (or arrow keys while focused) step one at a time, and
   the card slides in from the side it came from.
   ─────────────────────────────────────────────────────────────────────────── */
export function CarouselBlock({ block }: { block: BlockOf<"carousel"> }) {
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const items = block.items;
  const item = items[index];
  const above = Math.min(index, 2);
  const below = Math.min(items.length - 1 - index, 2);
  const EDGE = 12;

  const go = (next: number) => {
    const i = Math.max(0, Math.min(items.length - 1, next));
    if (i === index) return;
    setDir(i > index ? 1 : -1);
    setIndex(i);
    track("chip_clicked", { carousel: "projects", to: items[i].title });
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label={block.title ?? "Projects"}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowDown") go(index + 1);
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") go(index - 1);
      }}
      className="flex min-w-0 flex-col gap-2 outline-none"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="kit-small text-muted-foreground truncate">{block.title ?? "Projects"}</h3>
        {items.length > 1 ? (
          /* Previous, where you are, next: bare chevrons that only show a
             ground on hover. */
          <div className="-mr-2 inline-flex items-center">
            <IconButton aria-label="Previous project" disabled={index === 0} onClick={() => go(index - 1)}>
              <CaretLeft className="size-3.5" aria-hidden />
            </IconButton>
            <span className="text-muted-foreground px-1 text-[12px] leading-4 font-medium tabular-nums" aria-live="polite">
              {index + 1} of {items.length}
            </span>
            <IconButton aria-label="Next project" disabled={index === items.length - 1} onClick={() => go(index + 1)}>
              <CaretRight className="size-3.5" aria-hidden />
            </IconButton>
          </div>
        ) : null}
      </div>

      {/* The open card, with the collapsed ones peeking out above and below. */}
      <div
        className="relative transition-[padding] duration-(--dur-med) ease-(--ease)"
        style={{ paddingTop: above * EDGE, paddingBottom: below * EDGE }}
      >
        {Array.from({ length: above }, (_, k) => k + 1).map((depth) => (
          <button
            key={`above-${depth}`}
            type="button"
            aria-label={`Show ${items[index - depth].title}`}
            onClick={() => go(index - depth)}
            className={EDGE_BUTTON}
            style={{ top: (above - depth) * EDGE, bottom: below * EDGE, marginInline: depth * 12, opacity: 1 - depth * 0.25, zIndex: 3 - depth }}
          />
        ))}
        {Array.from({ length: below }, (_, k) => k + 1).map((depth) => (
          <button
            key={`below-${depth}`}
            type="button"
            aria-label={`Show ${items[index + depth].title}`}
            onClick={() => go(index + depth)}
            className={EDGE_BUTTON}
            style={{ top: above * EDGE, bottom: (below - depth) * EDGE, marginInline: depth * 12, opacity: 1 - depth * 0.25, zIndex: 3 - depth }}
          />
        ))}
        <article
          key={item.href}
          aria-roledescription="slide"
          aria-label={`${index + 1} of ${items.length}: ${item.title}`}
          className={cn(
            "bg-card relative z-10 flex flex-col gap-3 rounded-md border p-5",
            dir > 0 ? "anim-settle-in" : "anim-settle-down",
          )}
        >
          <CardHead logo={item.logo} company={item.eyebrow} badges={badgesOf(item)} />
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className={cn(KIT_TITLE, "truncate font-medium")}>{item.title}</span>
            <span className="kit-small text-muted-foreground truncate">{item.subtitle ?? item.eyebrow}</span>
          </div>
          {item.body ? (
            <p className={cn(KIT_BODY, "text-muted-foreground line-clamp-3 font-normal text-pretty")}>{withArrows(item.body)}</p>
          ) : null}
          {item.note ? <RoleNote note={item.note} /> : null}
          <div className="mt-1 flex flex-wrap gap-2">
            <Button href={item.href} onClick={() => track("link_clicked", { href: item.href })}>
              View project <ArrowRight aria-hidden />
            </Button>
            {item.secondary ? (
              <Button
                variant="secondary"
                href={item.secondary.href}
                onClick={() => track("link_clicked", { href: item.secondary!.href })}
              >
                {item.secondary.label}
              </Button>
            ) : null}
          </div>
        </article>
      </div>
    </section>
  );
}
