"use client";

import { useEffect, useState } from "react";

import { UNFRAME_BLOCKS } from "@/components/blocks/block-frame";
import { BlockView } from "@/components/blocks/block-view";
import type { Block } from "@/components/blocks/schema";
import type { CaseStudyData } from "@/lib/case-study-data";
import { cn } from "@/lib/utils";

import { CaseStudyView } from "./case-study-view";

/** A case study in the canvas: its own view (tabs, pictures, composed
 *  views), loaded when the agent opened it, or handed over already loaded
 *  when a link was clicked. If it can't load, the agent's blocks stand in. */
export function CaseStudyCanvas({ slug, data: given, fallback }: { slug: string; data?: CaseStudyData; fallback: Block[] }) {
  const [data, setData] = useState<CaseStudyData | null | undefined>(given);
  useEffect(() => {
    if (given) return;
    let live = true;
    fetch(`/api/case-study/${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? (r.json() as Promise<CaseStudyData>) : null))
      .catch(() => null)
      .then((d) => {
        if (live) setData(d);
      });
    return () => {
      live = false;
    };
  }, [slug, given]);

  if (data) return <CaseStudyView data={data} inCanvas />;
  if (data === null) {
    return (
      <div className={cn("flex flex-col gap-d-6", UNFRAME_BLOCKS)}>
        {fallback.map((block, i) => (
          <BlockView key={i} block={block} />
        ))}
      </div>
    );
  }
  return (
    <div aria-busy className="flex flex-col gap-3">
      <span className="bg-muted h-4 w-3/4 rounded-md motion-safe:animate-pulse" />
      <span className="bg-muted h-4 w-2/3 rounded-md motion-safe:animate-pulse" />
      <span className="bg-muted mt-4 h-8 w-1/2 rounded-md motion-safe:animate-pulse" />
    </div>
  );
}
