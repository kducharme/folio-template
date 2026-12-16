import Link from "next/link";

import { withArrows } from "@/components/ds/arrow-text";
import { linkVariants } from "@/components/ds/buttons";
import { KIT_BODY, KIT_TITLE } from "@/components/ds/kit/kit-row";
import { cn } from "@/lib/utils";

import { BlockFrame } from "./block-frame";
import type { BlockOf } from "./schema";

export function TimelineBlock({ block }: { block: BlockOf<"timeline"> }) {
  return (
    <BlockFrame>
      {block.title ? <h3 className={cn(KIT_TITLE, "mb-d-4 truncate")}>{block.title}</h3> : null}
      <ol className="flex flex-col">
        {block.items.map((item, i) => (
          <li key={`${item.when}-${item.title}`} className="grid grid-cols-[96px_16px_1fr] gap-x-3">
            <span className="kit-small text-muted-foreground pt-[3px] text-right tabular-nums">{item.when}</span>
            <span className="flex flex-col items-center" aria-hidden>
              <span className="bg-primary mt-[7px] size-2 shrink-0 rounded-full" />
              {i < block.items.length - 1 ? <span className="bg-border w-px flex-1" /> : null}
            </span>
            <div className={cn("min-w-0", i < block.items.length - 1 && "pb-d-5")}>
              {item.href ? (
                <Link href={item.href} className={cn(KIT_TITLE, linkVariants({ tone: "title" }))}>
                  {item.title}
                </Link>
              ) : (
                <p className={KIT_TITLE}>{withArrows(item.title)}</p>
              )}
              {item.detail ? <p className={cn(KIT_BODY, "mt-1 text-pretty")}>{withArrows(item.detail)}</p> : null}
            </div>
          </li>
        ))}
      </ol>
    </BlockFrame>
  );
}
