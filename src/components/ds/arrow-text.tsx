import { Children, type ReactNode } from "react";
import { ArrowRight } from "@phosphor-icons/react/ssr";

/** A typed arrow ("0→1", "Agent → Memory") drawn as Phosphor's ArrowRight,
 *  sized and set on the text's baseline. Strings pass through; anything else
 *  is left alone. Safe on the server and the client. */
export function withArrows(node: ReactNode): ReactNode {
  return Children.map(node, (child) => {
    if (typeof child !== "string" || !child.includes("→")) return child;
    return child.split("→").flatMap((part, i) =>
      i === 0
        ? [part]
        : [<ArrowRight key={i} aria-label="to" className="mx-[0.1em] inline size-[0.9em] align-[-0.1em]" />, part],
    );
  });
}
