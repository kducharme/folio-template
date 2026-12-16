import { KitAlert } from "@/components/ds/kit/kit-alert";

import type { BlockOf } from "./schema";

/** Frameless: the alert's own rule is its edge. */
export function CalloutBlock({ block }: { block: BlockOf<"callout"> }) {
  return <KitAlert tone={block.tone} title={block.title} body={block.body} />;
}
