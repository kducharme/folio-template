import Image from "next/image";
import type { ReactNode } from "react";

import { AVATAR_PATH } from "@/lib/designer-public";
import { cn } from "@/lib/utils";

/** An agent turn: the designer's avatar at the top left, the answer beside it.
 *  Visitor messages stay avatar-less bubbles on the right. */
export function AgentRow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div data-turn="agent" className={cn("flex min-w-0 items-start gap-3", className)}>
      <Image
        src={AVATAR_PATH}
        alt=""
        aria-hidden
        width={32}
        height={32}
        className="border-border size-8 shrink-0 rounded-full border object-cover"
      />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
