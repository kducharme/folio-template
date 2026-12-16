import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/ssr";

import { withArrows } from "@/components/ds/arrow-text";
import { KIT_BODY, KIT_TITLE } from "@/components/ds/kit/kit-row";
import { cn } from "@/lib/utils";

import { BlockFrame } from "./block-frame";
import type { BlockOf } from "./schema";

/** Numbered points: the number in the display serif, a bold line, a sentence,
 *  and the project that backs it up. Rows split by a hairline. */
export function PointsBlock({ block }: { block: BlockOf<"points"> }) {
  return (
    <BlockFrame className="p-5">
      {block.title ? <h3 className={cn(KIT_TITLE, "mb-2 truncate")}>{block.title}</h3> : null}
      <ol className="divide-border/60 flex flex-col divide-y">
        {block.items.map((item, i) => (
          <li key={item.title} className="grid grid-cols-[28px_1fr] gap-x-2 py-4 first:pt-2 last:pb-0">
            <span className="font-display text-muted-foreground text-[20px] leading-[22px] tabular-nums" aria-hidden>
              {i + 1}
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <p className={cn(KIT_TITLE, "font-medium text-pretty")}>{withArrows(item.title)}</p>
              {item.body ? <p className={cn(KIT_BODY, "font-normal text-pretty")}>{withArrows(item.body)}</p> : null}
              {item.href && item.label ? (
                <Link
                  href={item.href}
                  className="kit-small text-foreground hover:text-primary mt-1 inline-flex w-fit items-center gap-1 underline-offset-4 transition-colors hover:underline"
                >
                  {item.label}
                  <ArrowRight className="size-3" aria-hidden />
                </Link>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </BlockFrame>
  );
}
