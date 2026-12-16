import { FigureGrid } from "@/components/ds/figure";
import { KIT_TITLE } from "@/components/ds/kit/kit-row";
import { cn } from "@/lib/utils";

import { BlockFrame } from "./block-frame";
import type { BlockOf } from "./schema";

/** Pictures of the work, as the same bento the case studies use: one whole,
 *  several as tiles. Each opens full size. */
export function GalleryBlock({ block }: { block: BlockOf<"gallery"> }) {
  return (
    <BlockFrame className="p-5">
      {block.title ? <h3 className={cn(KIT_TITLE, "mb-3 truncate")}>{block.title}</h3> : null}
      <FigureGrid items={block.images} />
    </BlockFrame>
  );
}
