import Link from "next/link";
import { ArrowDown, ArrowRight } from "@phosphor-icons/react/ssr";

import { withArrows } from "@/components/ds/arrow-text";
import { KIT_TITLE } from "@/components/ds/kit/kit-row";
import { cn } from "@/lib/utils";

import { BlockFrame } from "./block-frame";
import type { BlockOf } from "./schema";

/** Before and after: where the work started on a quiet ground, where it
 *  landed on a teal one (a category hue, not a status), an arrow between (down on a narrow column). */
export function ContrastBlock({ block }: { block: BlockOf<"contrast"> }) {
  const title = block.title ? (
    block.href ? (
      <Link href={block.href} className={cn(KIT_TITLE, "truncate font-medium hover:underline")}>
        {block.title}
      </Link>
    ) : (
      <h3 className={cn(KIT_TITLE, "truncate font-medium")}>{block.title}</h3>
    )
  ) : null;
  return (
    <BlockFrame className="@container flex flex-col gap-3 p-5">
      {title}
      <div className="grid items-stretch gap-2 @md:grid-cols-[1fr_auto_1fr]">
        <Side label={block.before.label} body={block.before.body} className="bg-recessed-background" labelClass="text-muted-foreground" />
        <span className="text-muted-foreground flex items-center justify-center" aria-hidden>
          <ArrowDown className="size-4 @md:hidden" />
          <ArrowRight className="hidden size-4 @md:block" />
        </span>
        <Side label={block.after.label} body={block.after.body} className="bg-tag-teal" labelClass="text-tag-teal-ink" />
      </div>
    </BlockFrame>
  );
}

function Side({ label, body, className, labelClass }: { label: string; body: string; className: string; labelClass: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1 rounded-md p-4", className)}>
      <span className={cn("kit-small font-semibold", labelClass)}>{label}</span>
      <p className="text-foreground text-[14px] leading-[22px] font-normal text-pretty">{withArrows(body)}</p>
    </div>
  );
}
