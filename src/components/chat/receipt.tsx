"use client";

import { useState } from "react";
import { isToolUIPart, type UIMessage } from "ai";
import { CaretRight } from "@phosphor-icons/react";

import { parseToolResult } from "@/components/blocks/block-view";
import { SourceChip } from "@/components/blocks/sources";
import { linkVariants } from "@/components/ds/buttons";
import { track } from "@/lib/track-client";
import { cn } from "@/lib/utils";

/* ── "How I answered" ─────────────────────────────────────────────────────────
   Under every answer, one quiet line; it unfolds in place to show the record:
   what the agent did, in order (tools with their inputs, memory it saved),
   the passages it drew on, and what the answer cost (model, time, tokens,
   how much came from cache). An inspectable record of steps, not a dump of
   its reasoning.
   ─────────────────────────────────────────────────────────────────────────── */

type Meta = {
  model?: string;
  backend?: string;
  memoryLines?: number;
  latencyMs?: number;
  inputTokens?: number | null;
  outputTokens?: number | null;
  cacheReadTokens?: number | null;
};

const DID: Record<string, string> = {
  show_project_card: "Showed projects",
  show_case_study_section: "Showed a case study section",
  open_case_study: "Opened the full case study",
  show_points: "Made the case in points",
  show_quote: "Quoted my notes",
  show_before_after: "Showed the before and after",
  show_visuals: "Showed pictures of the work",
  show_role_fit: "Mapped the role to my work",
  show_highlights: "Showed my highlights",
  show_impact: "Showed results",
  show_timeline: "Showed my career timeline",
  compare_projects: "Compared projects",
  suggest_questions: "Suggested follow-ups",
  show_contact: "Showed how to reach them",
  remember: "Saved a memory",
  restyle_view: "Restyled the page",
  fit_brief: "Built a fit brief",
  load_skill: "Loaded a skill",
  compose_view: "Composed a view",
};

function unwrap(output: unknown): unknown {
  if (typeof output === "string") {
    try {
      return JSON.parse(output);
    } catch {
      return output;
    }
  }
  if (output && typeof output === "object" && "content" in output) {
    const c = (output as { content: { type: string; text?: string }[] }).content;
    const t = Array.isArray(c) ? c.find((x) => x?.type === "text") : null;
    return t?.text ? unwrap(t.text) : output;
  }
  return output;
}

function describeInput(input: unknown) {
  if (!input || typeof input !== "object") return undefined;
  const parts = Object.entries(input as Record<string, unknown>)
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : typeof v === "string" ? v.slice(0, 80) : JSON.stringify(v)}`);
  return parts.length ? parts.join(" · ") : undefined;
}

export function analyze(message: UIMessage) {
  const steps: { title: string; detail?: string }[] = [];
  const sources = new Set<string>();
  for (const part of message.parts) {
    if (part.type === "text") {
      for (const m of part.text.matchAll(/\]\(src:([^)\s]+)\)/g)) sources.add(m[1]);
      continue;
    }
    if (!isToolUIPart(part) || part.state !== "output-available") continue;
    const name = (part.type === "dynamic-tool" ? part.toolName : part.type.slice(5)).replace(/^mcp__[^_]+__/, "");
    const out = unwrap(part.output) as Record<string, unknown> | null;
    if (name === "remember") {
      const note = (out?.memory as { note?: string } | null)?.note;
      if (note) steps.push({ title: DID.remember, detail: note });
      continue;
    }
    steps.push({ title: DID[name] ?? name, detail: describeInput(part.input) });
    const res = parseToolResult(part.output);
    if (res.ok) {
      for (const b of [...res.value.thread, ...(res.value.panel?.blocks ?? [])]) b.sources?.forEach((s) => sources.add(s));
    }
  }
  return { steps, sources: [...sources] };
}

export function Receipt({ message }: { message: UIMessage }) {
  const [open, setOpen] = useState(false);
  const meta = (message.metadata ?? {}) as Meta;
  const { steps, sources } = analyze(message);
  if (!meta.model && !steps.length) return null;

  const seconds = meta.latencyMs ? `${(meta.latencyMs / 1000).toFixed(1)}s` : null;
  const cached =
    meta.inputTokens && meta.cacheReadTokens ? Math.round((100 * meta.cacheReadTokens) / meta.inputTokens) : null;
  const summary = [steps.length ? `${steps.length} step${steps.length === 1 ? "" : "s"}` : null, seconds]
    .filter(Boolean)
    .join(" · ");
  const usage = [
    seconds,
    meta.inputTokens ? `${meta.inputTokens.toLocaleString()} in / ${(meta.outputTokens ?? 0).toLocaleString()} out` : null,
    cached !== null ? `${cached}% from cache` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="flex flex-col">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          if (!open) track("block_opened", { receipt: message.id });
          setOpen((o) => !o);
        }}
        className={cn(linkVariants({ tone: "label" }), "-ml-1 flex w-fit items-center gap-1.5 rounded-md px-1 py-0.5 text-[12px] leading-4 font-medium")}
      >
        <CaretRight className={cn("size-3 transition-transform duration-(--dur-med) ease-(--ease)", open && "rotate-90")} aria-hidden />
        How I answered{summary ? <span className="text-placeholder-foreground">· {summary}</span> : null}
      </button>

      {/* Unfolds in place: the record of this answer, no panel. */}
      <div
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-(--dur-slow) ease-(--ease) motion-reduce:transition-none",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="min-h-0 overflow-hidden" inert={!open}>
          <div className="bg-card mt-2 flex flex-col gap-3 rounded-md border p-4 text-[13px] leading-5">
            {usage ? <p className="text-muted-foreground tabular-nums">{usage}</p> : null}
            {steps.length ? (
              <ol className="flex flex-col gap-1.5">
                {steps.map((step, i) => (
                  <li key={i} className="flex min-w-0 gap-2">
                    <span className="text-label-foreground w-4 shrink-0 tabular-nums">{i + 1}</span>
                    <span className="min-w-0">
                      <span className="text-foreground font-medium">{step.title}</span>
                      {step.detail ? <span className="text-muted-foreground block truncate">{step.detail}</span> : null}
                    </span>
                  </li>
                ))}
              </ol>
            ) : null}
            {sources.length ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-label-foreground mr-1">Drawn from</span>
                {sources.map((id) => (
                  <SourceChip key={id} id={id} />
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground">This answer didn&apos;t draw on a specific passage of my notes.</p>
            )}
            <p className="text-label-foreground">
              {meta.model ?? "The model"}
              {meta.backend === "claude-code" ? ", running locally through Claude Code" : ""}. Tools only show content
              from my files.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
