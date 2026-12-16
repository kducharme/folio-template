import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/ssr";

import { withArrows } from "@/components/ds/arrow-text";
import { KIT_BODY, KIT_TITLE } from "@/components/ds/kit/kit-row";
import { cn } from "@/lib/utils";

import { BlockFrame } from "./block-frame";
import type { BlockOf } from "./schema";

/** The role, mapped to the work: what it asks for on the left, the work that
 *  shows it on the right with a way into the project. Stacked on a phone. */
export function FitBlock({ block }: { block: BlockOf<"fit"> }) {
  return (
    <BlockFrame className="@container p-5">
      {block.title ? <h3 className={cn(KIT_TITLE, "mb-3")}>{block.title}</h3> : null}
      <div className="kit-small text-label-foreground hidden grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-6 pb-2 @lg:grid">
        <span>The role asks for</span>
        <span>Where I&apos;ve done it</span>
      </div>
      <ul className="divide-border/60 border-border/60 flex flex-col divide-y border-t">
        {block.rows.map((row) => (
          <li key={row.need} className="grid grid-cols-1 gap-1.5 py-4 last:pb-0 @lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @lg:gap-6">
            <p className={cn(KIT_TITLE, "font-medium text-pretty")}>{withArrows(row.need)}</p>
            <div className="flex min-w-0 flex-col gap-1">
              <p className={cn(KIT_BODY, "font-normal text-pretty")}>{withArrows(row.evidence)}</p>
              {row.href && row.label ? (
                <Link
                  href={row.href}
                  className="kit-small text-foreground hover:text-primary inline-flex w-fit items-center gap-1 underline-offset-4 transition-colors hover:underline"
                >
                  {row.label}
                  <ArrowRight className="size-3" aria-hidden />
                </Link>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </BlockFrame>
  );
}
