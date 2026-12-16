"use client";

import { useEffect, useId, useState } from "react";

import { KIT_TITLE } from "@/components/ds/kit/kit-row";
import { cn } from "@/lib/utils";

import { BlockFrame } from "./block-frame";
import type { BlockOf } from "./schema";

/** Mermaid, loaded on first use and rendered with `securityLevel: "strict"`
 *  (no click handlers, no HTML labels). If the source doesn't parse, the
 *  block shows the source instead of an error. */
export function DiagramBlock({ block }: { block: BlockOf<"diagram"> }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [svg, setSvg] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const mermaid = (await import("mermaid")).default;
        const dark = document.documentElement.dataset.mode === "dark";
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: dark ? "dark" : "neutral",
          fontFamily: "var(--font-body)",
        });
        const { svg } = await mermaid.render(`diagram-${id}`, block.code);
        if (!cancelled) setSvg(svg);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [block.code, id]);

  return (
    <BlockFrame>
      {block.title ? <h3 className={cn(KIT_TITLE, "mb-d-3 truncate")}>{block.title}</h3> : null}
      {failed ? (
        <pre className="bg-recessed-background text-muted-foreground overflow-x-auto rounded-md p-3 text-[12px] leading-5">
          {block.code}
        </pre>
      ) : svg ? (
        <div
          className="flex justify-center overflow-x-auto [&_svg]:h-auto [&_svg]:max-w-full"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <div className="bg-recessed-background h-40 animate-pulse rounded-md" aria-label="Drawing diagram" />
      )}
      {block.caption ? <p className="kit-small text-muted-foreground mt-3">{block.caption}</p> : null}
    </BlockFrame>
  );
}
