"use client";

import { useRef, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUp, Plus, X } from "@phosphor-icons/react";

import { BlockView } from "@/components/blocks/block-view";
import type { Block } from "@/components/blocks/schema";
import { IconButton, tabVariants } from "@/components/ds/buttons";
import { SuggestionChip } from "@/components/ds/suggestion-chip";
import { ThinkingIndicator } from "@/components/ds/thinking-indicator";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { track } from "@/lib/track-client";
import { cn } from "@/lib/utils";

export type ViewTab = { id: string; title: string; prompt: string; blocks: Block[] };

const tab = (active: boolean) => tabVariants({ look: "underline", active });

const IDEAS = ["Just the numbers", "The key decisions", "The one-minute version", "For an engineering lead"];

/* ── Ways to see a project ────────────────────────────────────────────────────
   Walkthrough (the case study as written) and Impact are everyone's; "+"
   opens a popover where a visitor describes a view (or picks an idea), which
   the agent composes from the designer's notes and saves as their own tab, here and
   on later visits.
   ─────────────────────────────────────────────────────────────────────────── */
export function ProjectViews({
  project,
  walkthrough,
  impact,
  views: initial,
  syncUrl = true,
}: {
  project: string;
  walkthrough: ReactNode;
  impact: Block[];
  views: ViewTab[];
  /** Keep the open tab in the URL (?view=). Off in the canvas on Home. */
  syncUrl?: boolean;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const [views, setViews] = useState(initial);
  const [active, setActive] = useState<string>(() => {
    const want = syncUrl ? params.get("view") : null;
    if (want === "impact" && impact.length) return "impact";
    return want && initial.some((v) => v.id === want) ? want : "walkthrough";
  });
  const [composing, setComposing] = useState(false);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const select = (id: string) => {
    setActive(id);
    setComposing(false);
    track("chip_clicked", { project, view: id });
    if (!syncUrl) return;
    const url = new URL(window.location.href);
    if (id === "walkthrough") url.searchParams.delete("view");
    else url.searchParams.set("view", id);
    router.replace(url.pathname + url.search, { scroll: false });
  };

  async function compose(prompt: string) {
    const text = prompt.trim();
    if (!text || pending) return;
    setPending(text);
    setError(null);
    setComposing(false);
    setDraft("");
    const res = await fetch("/api/views", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ project, prompt: text }),
    }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { view?: ViewTab; error?: string } | null;
    setPending(null);
    if (!data?.view) {
      setError(data?.error ?? "I couldn't compose that view just now.");
      return;
    }
    setViews((v) => [...v, data.view!]);
    select(data.view.id);
  }

  async function remove(id: string) {
    setViews((v) => v.filter((x) => x.id !== id));
    if (active === id) select("walkthrough");
    await fetch(`/api/views?id=${id}`, { method: "DELETE" }).catch(() => null);
  }

  const current = views.find((v) => v.id === active);

  return (
    <div className="flex flex-col gap-8">
      <div role="tablist" aria-label="Ways to see this project" className="quiet-scroll flex items-center gap-5 overflow-x-auto border-b">
        <button role="tab" aria-selected={active === "walkthrough"} className={tab(active === "walkthrough")} onClick={() => select("walkthrough")}>
          Walkthrough
        </button>
        {impact.length ? (
          <button role="tab" aria-selected={active === "impact"} className={tab(active === "impact")} onClick={() => select("impact")}>
            Impact
          </button>
        ) : null}
        {views.map((v) => (
          /* The remove button floats in the gap after the tab, so a hidden
             one doesn't push "+" away. */
          <span key={v.id} className={cn(tab(active === v.id), "group relative")}>
            <button
              role="tab"
              aria-selected={active === v.id}
              title={v.prompt}
              onClick={() => select(v.id)}
              className="focus-visible:ring-ui-focus rounded-sm outline-none focus-visible:ring-2"
            >
              {v.title}
            </button>
            <IconButton
              size="20"
              aria-label={`Remove ${v.title}`}
              onClick={() => remove(v.id)}
              className="absolute top-1/2 -right-5 -translate-y-1/2 opacity-0 transition-[opacity,color,background-color] group-hover:opacity-100 focus-visible:opacity-100"
            >
              <X aria-hidden />
            </IconButton>
          </span>
        ))}
        {pending ? <span className={cn(tab(false), "text-shimmer")}>New view</span> : null}
        <Popover open={composing} onOpenChange={setComposing}>
          <PopoverTrigger asChild>
            <IconButton size="28" aria-label="Describe a view" disabled={!!pending}>
              <Plus aria-hidden />
            </IconButton>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            sideOffset={8}
            onOpenAutoFocus={(e) => {
              e.preventDefault();
              input.current?.focus();
            }}
            className="w-[min(360px,calc(100vw-32px))] gap-1 rounded-md p-2"
          >
            <form
              className="border-border flex items-center gap-2 rounded-md border py-1 pr-1 pl-3"
              onSubmit={(e) => {
                e.preventDefault();
                void compose(draft);
              }}
            >
              <input
                ref={input}
                value={draft}
                maxLength={400}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Describe a view of this project"
                className="placeholder:text-placeholder-foreground min-w-0 flex-1 bg-transparent text-sm outline-none"
              />
              <IconButton type="submit" tone="primary" aria-label="Compose view" disabled={!draft.trim()}>
                <ArrowUp aria-hidden />
              </IconButton>
            </form>
            <p className="kit-small text-label-foreground px-1 pt-3 pb-2">Or try</p>
            <div className="flex flex-wrap gap-2 px-1 pb-1">
              {IDEAS.map((idea) => (
                <SuggestionChip key={idea} label={idea} onSelect={() => void compose(idea)} />
              ))}
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {error ? <p className="kit-p text-muted-foreground">{error}</p> : null}

      {pending ? (
        <ThinkingIndicator stages={["Reading my notes", "Choosing what matters for this", "Composing the view"]} cadence={4000} />
      ) : active === "walkthrough" ? (
        walkthrough
      ) : active === "impact" ? (
        <div className="flex flex-col gap-6">{impact.map((b, i) => <BlockView key={i} block={b} />)}</div>
      ) : current ? (
        <div className="anim-settle-in flex flex-col gap-6">{current.blocks.map((b, i) => <BlockView key={i} block={b} cite />)}</div>
      ) : null}
    </div>
  );
}
