"use client";

import { useState } from "react";
import { ArrowsOut } from "@phosphor-icons/react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { pressableVariants } from "@/components/ds/interactive";
import { cn } from "@/lib/utils";

export type FigureItem = { src: string; alt: string; caption?: string; width?: number; height?: number };

/** A picture of the work with its caption. Board screenshots are dense, so a
 *  click always opens it full size (scrollable when it's bigger than the
 *  screen). Two looks:
 *  - "fit": the whole picture, at most 480px tall, a tall one centered on the
 *    recessed ground instead of running down the page.
 *  - "tile": a fixed shape for grids, cropped from the top (screens read top
 *    down), its caption held to two lines; the full caption is in the
 *    full-size view.
 *  Width and height reserve its space, so nothing jumps as it loads. */
export function Figure({
  src,
  alt,
  caption,
  width,
  height,
  look = "fit",
  className,
}: FigureItem & { look?: "fit" | "tile"; className?: string }) {
  const [open, setOpen] = useState(false);
  const [broken, setBroken] = useState(false);
  const tile = look === "tile";
  /* A strip or a tall screen would lose most of itself to the tile's crop:
     in a tile it's shown whole instead, on the recessed ground. */
  const ratio = width && height ? width / height : 16 / 10;
  const whole = tile && (ratio > 2.4 || ratio < 1.1);
  return (
    <figure className={cn("flex min-w-0 flex-col gap-2", className)}>
      {broken ? (
        <div className="bg-recessed-background text-muted-foreground kit-small flex aspect-video items-center justify-center rounded-md border">
          Image unavailable
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`Open full size: ${alt}`}
          className={cn(
            pressableVariants({ surface: "card" }),
            "group bg-recessed-background relative flex w-full justify-center overflow-hidden p-0",
            tile && "aspect-[16/10]",
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- served behind sign-in, not through the image optimizer */}
          <img
            src={src}
            alt={alt}
            width={width}
            height={height}
            loading="lazy"
            onError={() => setBroken(true)}
            className={cn(
              "block",
              tile
                ? whole
                  ? "h-full w-full object-contain p-3"
                  : "h-full w-full object-cover object-top"
                : "h-auto max-h-[480px] w-auto max-w-full",
            )}
          />
          <span
            aria-hidden
            className="bg-background/90 text-foreground absolute top-3 right-3 flex size-8 items-center justify-center rounded-md opacity-0 shadow-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
          >
            <ArrowsOut className="size-4" />
          </span>
        </button>
      )}
      {caption ? (
        <figcaption className={cn("kit-small text-muted-foreground text-pretty", tile && "line-clamp-2")}>{caption}</figcaption>
      ) : null}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92dvh] w-auto max-w-[min(1400px,calc(100vw-2rem))] gap-3 overflow-auto p-3 sm:max-w-[min(1400px,calc(100vw-2rem))]">
          <DialogTitle className="sr-only">{alt}</DialogTitle>
          {caption ? <DialogDescription className="kit-small text-muted-foreground px-1 pr-10">{caption}</DialogDescription> : null}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} width={width} height={height} className="h-auto w-full rounded-md" />
        </DialogContent>
      </Dialog>
    </figure>
  );
}

/** Several pictures as a bento: one alone is shown whole; two sit side by
 *  side; three put the first large across the top; more fill two columns,
 *  the first spanning both when the count is odd. One column on a phone.
 *  Sized by its container, so it works in a case study and in the chat. */
export function FigureGrid({ items, className }: { items: FigureItem[]; className?: string }) {
  if (!items.length) return null;
  if (items.length === 1) return <Figure {...items[0]} className={className} />;
  const spanFirst = items.length % 2 === 1;
  return (
    <div className={cn("@container", className)}>
      <div className="grid grid-cols-1 gap-x-4 gap-y-5 @lg:grid-cols-2">
        {items.map((item, i) => (
          <Figure key={item.src} {...item} look="tile" className={cn(spanFirst && i === 0 && "@lg:col-span-2")} />
        ))}
      </div>
    </div>
  );
}
