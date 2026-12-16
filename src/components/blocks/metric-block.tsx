import { withArrows } from "@/components/ds/arrow-text";
import { KitStat, KitStats } from "@/components/ds/kit/kit-stat";
import { KIT_TITLE } from "@/components/ds/kit/kit-row";
import { cn } from "@/lib/utils";

import { BlockFrame } from "./block-frame";
import type { BlockOf } from "./schema";

/** Metrics in the display serif. A value that is still "TODO" renders as an
 *  em dash with a note, never as a number. */
export function MetricBlock({ block }: { block: BlockOf<"metric"> }) {
  return (
    <BlockFrame className="p-5">
      {block.title ? <h3 className={cn(KIT_TITLE, "mb-d-2 truncate")}>{block.title}</h3> : null}
      <KitStats count={block.items.length} className="[&>div]:border-y-0 [&>div]:py-0">
        {block.items.map((m) => {
          const todo = /^todo\b/i.test(m.value.trim());
          return (
            <KitStat
              key={m.label}
              label={withArrows(m.label)}
              value={todo ? "—" : withArrows(m.value)}
              insight={todo ? "Not shared yet" : m.note}
            />
          );
        })}
      </KitStats>
    </BlockFrame>
  );
}
