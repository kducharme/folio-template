"use client";

import { NotePencil } from "@phosphor-icons/react";

import { Markdown } from "@/components/ds/markdown";
import { cn } from "@/lib/utils";
import { KIT_TITLE } from "@/components/ds/kit/kit-row";

import { BlockFrame } from "./block-frame";
import type { BlockOf } from "./schema";

/** Drops "TODO: …" paragraphs from the prose. They are the designer's notes to
 *  himself (and to the agent), never shown; only a section with nothing
 *  written at all says so. */
function splitTodos(body: string) {
  const paras = body.split(/\n{2,}/);
  return {
    text: paras.filter((p) => !/^TODO\b/.test(p.trim())).join("\n\n"),
    hasTodo: paras.some((p) => /^TODO\b/.test(p.trim())),
  };
}

export function SectionBlock({ block }: { block: BlockOf<"section"> }) {
  const { text, hasTodo } = splitTodos(block.body);
  return (
    <BlockFrame className="flex flex-col gap-d-3">
      <div className="flex flex-col gap-1">
        {block.eyebrow ? <span className="kit-small text-muted-foreground">{block.eyebrow}</span> : null}
        <h3 className={cn(KIT_TITLE, "truncate")}>{block.title}</h3>
      </div>
      {text ? <Markdown className="text-foreground">{text}</Markdown> : null}
      {!text && (hasTodo || block.pending) ? (
        <div className="bg-recessed-background text-muted-foreground flex gap-2 rounded-md px-3 py-2.5">
          <NotePencil className="mt-[3px] size-4 shrink-0" aria-hidden />
          <p className="kit-p">
            the designer hasn&apos;t written this part yet.
          </p>
        </div>
      ) : null}
    </BlockFrame>
  );
}
