"use client";

import { z } from "zod";

import { ActionsBlock } from "./actions-block";
import { CalloutBlock } from "./callout-block";
import { CardBlock } from "./card-block";
import { ContrastBlock } from "./contrast-block";
import { FitBlock } from "./fit-block";
import { CarouselBlock } from "./carousel-block";
import { DiagramBlock } from "./diagram-block";
import { FallbackBlock } from "./fallback-block";
import { GalleryBlock } from "./gallery-block";
import { MetricBlock } from "./metric-block";
import { PointsBlock } from "./points-block";
import { QuoteBlock } from "./quote-block";
import { blockSchema, toolResultSchema, type Block, type ToolResult } from "./schema";
import { SectionBlock } from "./section-block";
import { SourceFooter } from "./sources";
import { TableBlock } from "./table-block";
import { TimelineBlock } from "./timeline-block";

function render(block: Block) {
  switch (block.kind) {
    case "card":
      return <CardBlock block={block} />;
    case "carousel":
      return <CarouselBlock block={block} />;
    case "section":
      return <SectionBlock block={block} />;
    case "timeline":
      return <TimelineBlock block={block} />;
    case "table":
      return <TableBlock block={block} />;
    case "gallery":
      return <GalleryBlock block={block} />;
    case "callout":
      return <CalloutBlock block={block} />;
    case "diagram":
      return <DiagramBlock block={block} />;
    case "quote":
      return <QuoteBlock block={block} />;
    case "metric":
      return <MetricBlock block={block} />;
    case "actions":
      return <ActionsBlock block={block} />;
    case "points":
      return <PointsBlock block={block} />;
    case "contrast":
      return <ContrastBlock block={block} />;
    case "fit":
      return <FitBlock block={block} />;
  }
}

/** Validates, then draws. Anything that doesn't match the kit's schema gets
 *  the fallback block instead of a crash. In the conversation a block's
 *  sources live in its message's receipt ("How I answered"); `cite` adds a
 *  folded "From…" line where there's no receipt (a composed project view). */
export function BlockView({ block, cite = false }: { block: unknown; cite?: boolean }) {
  const parsed = blockSchema.safeParse(block);
  if (!parsed.success) return <FallbackBlock reason={z.prettifyError(parsed.error)} />;
  const b = parsed.data;
  if (!cite || !b.sources?.length || b.kind === "actions") return render(b);
  return (
    <div className="min-w-0">
      {render(b)}
      <SourceFooter ids={b.sources} />
    </div>
  );
}

/** A tool's output arrives as the object itself (API backend), or, when the
 *  tool ran over MCP (the local Claude Code backend), as JSON inside MCP text
 *  content. Unwrap either to the object. */
function unwrap(output: unknown): unknown {
  if (typeof output === "string") {
    try {
      return JSON.parse(output);
    } catch {
      return output;
    }
  }
  const content = Array.isArray(output)
    ? output
    : output && typeof output === "object" && "content" in output
      ? (output as { content: unknown }).content
      : null;
  if (Array.isArray(content)) {
    const text = content.find(
      (c): c is { type: "text"; text: string } =>
        !!c && typeof c === "object" && (c as { type?: unknown }).type === "text",
    );
    if (text) return unwrap(text.text);
  }
  return output;
}

export function parseToolResult(output: unknown): { ok: true; value: ToolResult } | { ok: false; reason: string } {
  const parsed = toolResultSchema.safeParse(unwrap(output));
  return parsed.success
    ? { ok: true, value: parsed.data }
    : { ok: false, reason: z.prettifyError(parsed.error) };
}
