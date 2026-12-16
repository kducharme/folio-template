"use client";

import { Children, createContext, isValidElement, useContext, useState, type ReactNode } from "react";
import { CaretRight, Quotes } from "@phosphor-icons/react";

import { chipVariants, linkVariants } from "@/components/ds/buttons";
import { Tooltip } from "@/components/ds/tooltip";
import type { Citation } from "@/lib/attachments";
import { track } from "@/lib/track-client";
import { cn } from "@/lib/utils";

/* ── Citations ────────────────────────────────────────────────────────────────
   Labels for every source id (from the server, small). A chip shows where a
   block or a sentence came from: hovering it shows the passage, and clicking
   it adds it to the composer so the visitor can ask about it. */

type SourcesValue = {
  labels: Record<string, string>;
  open?: (id: string) => void;
  cite?: (citation: Citation) => void;
  quiet?: boolean;
};

const Ctx = createContext<SourcesValue>({ labels: {} });

export function SourcesProvider({ value, children }: { value: SourcesValue; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useSources = () => useContext(Ctx);

/* Passages fetched on first hover, kept for the page's life. */
const passages = new Map<string, Promise<string | null>>();
function passage(id: string) {
  if (!passages.has(id)) {
    passages.set(
      id,
      fetch(`/api/sources?id=${encodeURIComponent(id)}`)
        .then((r) => (r.ok ? (r.json() as Promise<{ body: string }>) : null))
        .then((s) => (s ? excerpt(s.body) : null))
        .catch(() => null),
    );
  }
  return passages.get(id)!;
}

/** The passage's first couple of sentences, without markdown. */
function excerpt(body: string) {
  const text = body
    .replace(/^TODO.*$/gm, "")
    .replace(/[*_`#>]/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > 220 ? `${text.slice(0, 217).replace(/\s+\S*$/, "")}…` : text;
}

const textOf = (node: ReactNode): string =>
  Children.toArray(node)
    .map((c) => (typeof c === "string" || typeof c === "number" ? String(c) : isValidElement<{ children?: ReactNode }>(c) ? textOf(c.props.children) : ""))
    .join("");

export function SourceChip({ id, children, className }: { id: string; children?: ReactNode; className?: string }) {
  const { labels, cite } = useSources();
  const [text, setText] = useState<string | null | undefined>(undefined);
  const label = labels[id];
  if (!label) return children ? <>{children}</> : null;
  const quote = textOf(children).trim() || label.split(" · ").at(-1) || label;
  return (
    <Tooltip
      variant="rich"
      content={
        <>
          <span className="text-[12px] leading-4 font-semibold">{label}</span>
          {text ? <span className="text-[12px] leading-4 font-normal opacity-80">{text}</span> : null}
          <span className="text-[11px] leading-4 font-medium opacity-60">Click to ask about it</span>
        </>
      }
    >
      <button
        type="button"
        onPointerEnter={() => {
          if (text === undefined) void passage(id).then(setText);
        }}
        onFocus={() => {
          if (text === undefined) void passage(id).then(setText);
        }}
        onClick={() => {
          track("chip_clicked", { source: id, via: "citation" });
          cite?.({ id, label, quote });
        }}
        aria-label={`${quote}: ask about ${label}`}
        className={cn(chipVariants({ kind: "citation" }), className)}
      >
        <Quotes className="text-muted-foreground size-3 shrink-0" aria-hidden />
        <span className="truncate">{children ?? label}</span>
      </button>
    </Tooltip>
  );
}

/** "From: …" under a block. */
/** Where a block came from, folded to one quiet line ("From 3 sources")
 *  that opens to the chips. */
export function SourceFooter({ ids }: { ids: string[] }) {
  const { labels, quiet } = useSources();
  const [open, setOpen] = useState(false);
  const known = ids.filter((id) => labels[id]);
  if (!known.length || quiet) return null;
  return (
    <div className="kit-small text-label-foreground mt-2 flex flex-wrap items-center gap-1 pl-1">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(linkVariants({ tone: "label" }), "flex items-center gap-1")}
      >
        <CaretRight className={cn("size-3 transition-transform duration-(--dur-fast)", open && "rotate-90")} aria-hidden />
        From {known.length === 1 ? labels[known[0]].split(" · ")[0] : `${known.length} sources`}
      </button>
      {open ? known.map((id) => <SourceChip key={id} id={id} className="anim-settle-in" />) : null}
    </div>
  );
}

/** Blocks inside hide their source lines (the welcome: a first impression,
 *  not a bibliography). */
export function QuietSources({ children }: { children: ReactNode }) {
  const value = useSources();
  return <Ctx.Provider value={{ ...value, quiet: true }}>{children}</Ctx.Provider>;
}
