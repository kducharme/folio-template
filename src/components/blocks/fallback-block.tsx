import { WarningCircle } from "@phosphor-icons/react/ssr";

import { BlockFrame } from "./block-frame";

/** Drawn in place of a block whose payload didn't validate, so one bad tool
 *  result never breaks the thread. The detail is for the designer, folded away. */
export function FallbackBlock({ reason }: { reason?: string }) {
  return (
    <BlockFrame className="bg-recessed-background flex gap-3">
      <WarningCircle className="text-muted-foreground mt-[3px] size-4 shrink-0" aria-hidden />
      <div className="min-w-0">
        <p className="kit-p text-foreground">This part of the answer couldn&apos;t be displayed.</p>
        {reason ? (
          <details className="mt-1">
            <summary className="kit-small text-muted-foreground cursor-pointer">Details</summary>
            <pre className="kit-small text-muted-foreground mt-2 overflow-x-auto whitespace-pre-wrap">{reason}</pre>
          </details>
        ) : null}
      </div>
    </BlockFrame>
  );
}
