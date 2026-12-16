"use client";

import { X } from "@phosphor-icons/react";

import { BlockHostProvider } from "@/components/blocks/block-host";
import { UNFRAME_BLOCKS } from "@/components/blocks/block-frame";
import { BlockView } from "@/components/blocks/block-view";
import { Tooltip } from "@/components/ds/tooltip";
import { CaseStudyCanvas } from "@/components/work/case-study-canvas";
import { cn } from "@/lib/utils";

import { useConversation, type PanelContent } from "./chat-provider";

/* The panel beside the thread: a flat card with a soft shadow, its top bar on
   the rail's surface. It shows one thing at a time, whatever the agent (or the
   visitor, from a card in the thread) last opened. */
export function DetailPanel({ className, content }: { className?: string; content?: PanelContent | null }) {
  const { panel: current, closePanel, send } = useConversation();
  /* `content` lets a closing panel keep drawing what it showed while it animates out. */
  const panel = content ?? current;
  if (!panel) return null;

  return (
    <aside
      aria-label={`${panel.title}: ${panel.subtitle ?? ""}`}
      className={cn(
        "bg-card flex min-h-0 min-w-0 flex-col overflow-hidden rounded-md shadow-(--panel-shadow)",
        className,
      )}
    >
      {/* Like the page's own top bar: the title, then where you are as an
          active tab would show it, on the panel's ground with a rule under. */}
      <header className="flex h-12 shrink-0 items-center gap-3 border-b pr-3 pl-6">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <h2 className="body-sm-semibold text-foreground shrink-0 truncate">{panel.title}</h2>
          {panel.subtitle ? (
            <span className="bg-muted text-foreground inline-flex h-7 min-w-0 items-center truncate rounded-md px-2.5 text-[13px] leading-5 font-semibold">
              {panel.subtitle}
            </span>
          ) : null}
        </div>
        <Tooltip content="Close" side="bottom">
          <button
            type="button"
            onClick={closePanel}
            aria-label="Close panel"
            className="text-muted-foreground hover:bg-muted hover:text-foreground flex size-8 shrink-0 items-center justify-center rounded-md transition-colors"
          >
            <X className="size-4" aria-hidden />
          </button>
        </Tooltip>
      </header>
      <div className="quiet-scroll min-h-0 flex-1 overflow-y-auto">
        <BlockHostProvider value={{ sendPrompt: send }}>
          {panel.caseStudy ? (
            <div key={panel.key} className="anim-settle-in p-d-6">
              <CaseStudyCanvas slug={panel.caseStudy} data={panel.caseStudyData} fallback={panel.blocks} />
            </div>
          ) : (
            <div key={panel.key} className={cn("anim-settle-in flex flex-col gap-d-6 p-d-6", UNFRAME_BLOCKS)}>
              {panel.blocks.map((block, i) => (
                <BlockView key={i} block={block} />
              ))}
            </div>
          )}
        </BlockHostProvider>
      </div>
    </aside>
  );
}
