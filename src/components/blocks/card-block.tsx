import Link from "next/link";

import { withArrows } from "@/components/ds/arrow-text";
import { linkVariants } from "@/components/ds/buttons";
import { KIT_BODY, KIT_TITLE } from "@/components/ds/kit/kit-row";
import { Pill } from "@/components/ds/pill";
import { cn } from "@/lib/utils";

import { ActionRow } from "./block-actions";
import { BlockFrame } from "./block-frame";
import { badgesOf, CardHead } from "./card-head";
import { RoleNote } from "./role-note";
import type { BlockOf } from "./schema";

/* The logo on its own row with the category badge beside it, then the
   title (14px medium), who and when as subtext, the summary at regular
   weight and the card's actions (the first one primary). 20px padding, like
   every project card. Tags show only on a card without a badge. */
export function CardBlock({ block }: { block: BlockOf<"card"> }) {
  return (
    <BlockFrame className="flex flex-col gap-3 p-5">
      <CardHead logo={block.logo} company={block.eyebrow ?? block.title} badges={badgesOf(block)} />
      <div className="flex min-w-0 flex-col gap-0.5">
        {block.href ? (
          <Link href={block.href} className={cn(KIT_TITLE, linkVariants({ tone: "title" }), "truncate font-medium")}>
            {block.title}
          </Link>
        ) : (
          <h3 className={cn(KIT_TITLE, "truncate font-medium")}>{block.title}</h3>
        )}
        {block.eyebrow ? <span className="kit-small text-muted-foreground">{block.eyebrow}</span> : null}
        {block.meta?.length ? (
          <span className="kit-small text-label-foreground">{block.meta.join(" · ")}</span>
        ) : null}
      </div>
      {block.body ? <p className={cn(KIT_BODY, "line-clamp-3 font-normal text-pretty")}>{withArrows(block.body)}</p> : null}
      {block.note ? <RoleNote note={block.note} /> : null}
      {block.tags?.length && !badgesOf(block).length ? (
        <div className="flex flex-wrap gap-1.5">
          {block.tags.map((t) => (
            <Pill key={t} variant="status-dot" tone="neutral" size="sm">
              {t}
            </Pill>
          ))}
        </div>
      ) : null}
      {block.actions?.length ? (
        <div className="mt-1">
          <ActionRow actions={block.actions} primaryFirst />
        </div>
      ) : null}
    </BlockFrame>
  );
}
