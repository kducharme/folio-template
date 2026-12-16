import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** The one hairline every block sits in, so prose and block never blur.
 *  Padding breathes with the visitor's density. */
export const BLOCK_FRAME = "block-frame border-border bg-card min-w-0 rounded-md border p-d-5";

/** Put on a surface that is already a card (the detail panel): its blocks
 *  drop their own frame instead of drawing a box inside a box. */
export const UNFRAME_BLOCKS = "[&_.block-frame]:rounded-none [&_.block-frame]:border-0 [&_.block-frame]:bg-transparent [&_.block-frame]:p-0";

export function BlockFrame({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn(BLOCK_FRAME, className)}>{children}</div>;
}
