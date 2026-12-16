import Image from "next/image";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** An agent turn. The owner's photo sits at the left only when content sets one.
 *  Otherwise the answer starts at the same inset as the rest of the thread.
 *  Visitor messages stay avatar-less bubbles on the right. */
export function AgentRow({
  children,
  className,
  photo,
}: {
  children: ReactNode;
  className?: string;
  photo?: string | null;
}) {
  return (
    <div data-turn="agent" className={cn("flex min-w-0 items-start", photo ? "gap-3" : undefined, className)}>
      {photo ? (
        photo.startsWith("/") ? (
          <Image
            src={photo}
            alt=""
            aria-hidden
            width={32}
            height={32}
            className="border-border size-8 shrink-0 rounded-full border object-cover"
          />
        ) : (
          // The owner picks the URL in content, so it is not a host Next can optimize.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" aria-hidden width={32} height={32} className="border-border size-8 shrink-0 rounded-full border object-cover" />
        )
      ) : null}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
