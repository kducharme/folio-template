"use client";

import { ArrowRight, Brain, BookOpenText, FileText, PaintBrush, SidebarSimple } from "@phosphor-icons/react";
import type { DynamicToolUIPart, ToolUIPart } from "ai";

import { BlockSkeleton, SKELETON_FOR } from "@/components/blocks/block-skeleton";
import { BlockView, parseToolResult } from "@/components/blocks/block-view";
import { FallbackBlock } from "@/components/blocks/fallback-block";
import { pressableVariants } from "@/components/ds/buttons";
import { CompanyLogo } from "@/components/ds/company-logo";
import { KIT_TITLE } from "@/components/ds/kit/kit-row";
import { cn } from "@/lib/utils";

import { useConversation, type PanelContent } from "./chat-provider";

const WORKING: Record<string, string> = {
  show_project_card: "Pulling up projects",
  show_case_study_section: "Pulling up that section",
  open_case_study: "Opening the case study",
  show_points: "Lining up the points",
  show_quote: "Finding the line in my notes",
  show_before_after: "Laying out the before and after",
  show_visuals: "Pulling up the work",
  show_role_fit: "Mapping the role to my work",
  show_highlights: "Pulling up my highlights",
  show_impact: "Gathering the results",
  show_timeline: "Laying out my career",
  show_gallery: "Finding the images",
  compare_projects: "Putting them side by side",
  suggest_questions: "Thinking of good questions",
  show_contact: "Getting my contact details",
  remember: "Saving to memory",
  load_skill: "Checking how I handle this",
  fit_brief: "Reading the role against my work",
  compose_view: "Composing the view",
  restyle_view: "Restyling the page",
  read_job_posting: "Reading the job posting",
};

/** MCP-bridged output arrives as JSON in text content. */
function unwrap(output: unknown): Record<string, unknown> | null {
  if (typeof output === "string") {
    try {
      return JSON.parse(output);
    } catch {
      return null;
    }
  }
  if (output && typeof output === "object" && "content" in output) {
    const c = (output as { content: { type: string; text?: string }[] }).content;
    const t = Array.isArray(c) ? c.find((x) => x?.type === "text") : null;
    return t?.text ? unwrap(t.text) : null;
  }
  return (output as Record<string, unknown>) ?? null;
}

/** The emoji the agent reacted with in this reply, if it did. */
export function reactionIn(message: { parts: { type: string }[] }): string | null {
  for (const p of message.parts) {
    const part = p as { type: string; toolName?: string; state?: string; output?: unknown };
    const name = (part.type === "dynamic-tool" ? (part.toolName ?? "") : part.type.replace(/^tool-/, "")).replace(/^mcp__[^_]+__/, "");
    if (name === "react" && part.state === "output-available") {
      const r = unwrap(part.output)?.reaction;
      if (typeof r === "string") return r;
    }
  }
  return null;
}

/** A quiet receipt line for tools that change state rather than show content. */
function Receipt({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="text-muted-foreground anim-settle-in flex items-center gap-2 text-[12px] leading-4 font-medium [&_svg]:size-3.5 [&_svg]:shrink-0">
      {icon}
      <span className="min-w-0 truncate">{children}</span>
    </div>
  );
}

/** The thread's handle on something that opened in the panel: names it, says
 *  whether it is the one showing, and reopens it. */
function PanelCard({ content }: { content: PanelContent }) {
  const { panel, openPanel, closePanel } = useConversation();
  const open = panel?.key === content.key;
  return (
    <button
      type="button"
      onClick={() => (open ? closePanel() : openPanel(content))}
      aria-pressed={open}
      className={cn(
        pressableVariants({ surface: "card" }),
        "group flex w-full min-w-0 items-center gap-3 px-4 py-3",
        open && "border-foreground/20",
      )}
    >
      {content.logo ? (
        <CompanyLogo src={content.logo} company={content.title} size={32} />
      ) : (
        <span className="bg-recessed-background text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-md">
          <SidebarSimple className="size-4" aria-hidden />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn(KIT_TITLE, "truncate")}>{content.subtitle ?? content.title}</span>
        <span className="kit-small text-muted-foreground truncate">{content.title}</span>
      </span>
      <span className="kit-small text-muted-foreground group-hover:text-foreground flex shrink-0 items-center gap-1">
        {open ? "Showing" : "Open"}
        {!open ? <ArrowRight className="size-3.5" aria-hidden /> : null}
      </span>
    </button>
  );
}

/** A tool call that failed (bad arguments, a thrown error). Over MCP these
 *  arrive as an output flagged `isError` rather than as an error state. */
function failed(part: ToolUIPart | DynamicToolUIPart) {
  if (part.state === "output-error") return true;
  const out = part.state === "output-available" ? (part.output as unknown) : null;
  return !!out && typeof out === "object" && (out as { isError?: unknown }).isError === true;
}

export function ToolPart({
  part,
  followed = false,
  live = true,
}: {
  part: ToolUIPart | DynamicToolUIPart;
  /** Something came after this part in the message: if the call failed, the
   *  agent has moved on (usually retried), so the visitor needn't see it. */
  followed?: boolean;
  /** The message is still streaming; an unfinished call in history (an
   *  interrupted reply) shows nothing instead of a stuck shimmer. */
  live?: boolean;
}) {
  /* Tools that ran over MCP (the local Claude Code backend) arrive as dynamic
     parts named mcp__<server>__<tool>. */
  const name = (part.type === "dynamic-tool" ? part.toolName : part.type.replace(/^tool-/, "")).replace(
    /^mcp__[^_]+__/,
    "",
  );

  /* A reaction shows on the visitor's bubble (reactionIn), never here, not
     even as a loading placeholder. */
  if (name === "react") return null;

  if (part.state === "input-streaming" || part.state === "input-available") {
    if (!live) return null;
    return <BlockSkeleton shape={SKELETON_FOR[name] ?? "line"} label={WORKING[name] ?? "Working on it"} />;
  }
  if (failed(part)) {
    if (followed) return null;
    return <FallbackBlock reason={part.state === "output-error" ? part.errorText : JSON.stringify(part.output)} />;
  }
  if (part.state !== "output-available") return null;

  if (name === "remember") {
    const m = unwrap(part.output)?.memory as { note?: string } | undefined;
    return m?.note ? (
      <Receipt icon={<Brain aria-hidden />}>
        Saved to memory · <span className="text-foreground/80">{m.note}</span>
      </Receipt>
    ) : null;
  }
  if (name === "load_skill") {
    const s = unwrap(part.output)?.skill as { name?: string } | undefined;
    return s?.name ? <Receipt icon={<BookOpenText aria-hidden />}>Using my {s.name.replace(/-/g, " ")} skill</Receipt> : null;
  }
  if (name === "read_job_posting") {
    const o = unwrap(part.output) as { posting?: { title?: string } } | null;
    return o?.posting?.title ? <Receipt icon={<FileText aria-hidden />}>Read the job posting · {o.posting.title}</Receipt> : null;
  }
  if (name === "restyle_view") {
    const d = unwrap(part.output)?.description as string | undefined;
    return d ? <Receipt icon={<PaintBrush aria-hidden />}>Restyled · {d}</Receipt> : null;
  }

  const result = parseToolResult(part.output);
  if (!result.ok) return <FallbackBlock reason={result.reason} />;
  const { thread, panel } = result.value;
  return (
    <div className="anim-settle-in flex min-w-0 flex-col gap-3">
      {thread.map((block, i) => (
        <BlockView key={i} block={block} />
      ))}
      {panel ? <PanelCard content={{ ...panel, key: part.toolCallId }} /> : null}
    </div>
  );
}
