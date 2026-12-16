"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CaretRight, MagnifyingGlass } from "@phosphor-icons/react";

import { BlockHostProvider, LatestTurnProvider } from "@/components/blocks/block-host";
import { BlockView } from "@/components/blocks/block-view";
import type { BlockKind } from "@/components/blocks/schema";
import { tabVariants } from "@/components/ds/buttons";
import { SECTION_LABEL } from "@/components/ds/section-label";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { KitEntry } from "@/lib/block-kit";
import { cn } from "@/lib/utils";

/* ── The block kit (/agent/blocks) ────────────────────────────────────────────
   After Roadrunner's catalog: a searchable list of the blocks on the left and
   the selected one on the right, with what it's for, the tools that draw it
   (folded, the descriptions the model reads), and a live example per
   variant, rendered by the same BlockView the conversation uses. The block
   and the variant are on the URL (?block=fit&variant=role), so a link opens
   exactly that example. On a phone the list is a row of pills above it. */

/* Examples are inert here: a chip shows as a chip, but tapping it sends
   nothing. */
const HOST = { sendPrompt: () => {} };

export function BlockKit({ entries }: { entries: KitEntry[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState("");

  const current = entries.find((e) => e.kind === params.get("block")) ?? entries[0];
  const example = current.examples.find((x) => x.id === params.get("variant")) ?? current.examples[0];

  const go = (kind: BlockKind, variant?: string) => {
    const next = new URLSearchParams({ block: kind, ...(variant ? { variant } : {}) });
    router.replace(`${pathname}?${next}`, { scroll: false });
  };

  const needle = query.trim().toLowerCase();
  const shown = needle
    ? entries.filter((e) => e.label.toLowerCase().includes(needle) || e.kind.includes(needle))
    : entries;

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-8 px-6 pt-12 pb-16 md:grid-cols-[208px_minmax(0,1fr)] md:gap-12">
      <nav aria-label="Blocks" className="flex min-w-0 flex-col gap-3 md:sticky md:top-12 md:self-start">
        <label className="relative block">
          <span className="sr-only">Search blocks</span>
          <MagnifyingGlass className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search blocks"
            className="border-border bg-card placeholder:text-placeholder-foreground focus-visible:border-foreground/40 h-9 w-full rounded-md border pr-3 pl-9 text-[14px] outline-none transition-colors"
          />
        </label>
        {shown.length ? (
          <ul className="quiet-scroll -mx-6 flex gap-1 overflow-x-auto px-6 md:mx-0 md:flex-col md:overflow-visible md:px-0">
            {shown.map((e) => (
              <li key={e.kind} className="shrink-0">
                <button
                  type="button"
                  aria-current={e.kind === current.kind ? "true" : undefined}
                  onClick={() => go(e.kind)}
                  className={cn(tabVariants({ look: "pill", active: e.kind === current.kind }), "h-8 text-[14px] md:w-full md:justify-start")}
                >
                  {e.label}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="kit-small text-muted-foreground px-1">No block matches. The list searches by name.</p>
        )}
      </nav>

      <article key={current.kind} className="anim-settle-in flex min-w-0 flex-col gap-8">
        <header className="flex flex-col gap-3">
          <h1 className="kit-display text-foreground">{current.label}</h1>
          <p className="kit-p text-muted-foreground max-w-[68ch] text-pretty">{current.purpose}</p>
          <Instructions entry={current} />
        </header>

        <section className="flex flex-col gap-5" aria-label="Example">
          <h2 className="kit-h2">Example</h2>
          {current.examples.length > 1 ? (
            <div className="flex flex-col gap-2">
              <span className={SECTION_LABEL}>Variant</span>
              <div role="tablist" aria-label="Variants" className="quiet-scroll -mx-6 flex gap-1 overflow-x-auto px-6 md:mx-0 md:flex-wrap md:px-0">
                {current.examples.map((x) => (
                  <button
                    key={x.id}
                    type="button"
                    role="tab"
                    aria-selected={x.id === example?.id}
                    onClick={() => go(current.kind, x.id)}
                    className={tabVariants({ look: "pill", active: x.id === example?.id })}
                  >
                    {x.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {example ? (
            /* At the conversation's measure, so it reads the way it does in
               the chat. */
            <div key={example.id} className="anim-settle-in max-w-[720px] min-w-0">
              <BlockHostProvider value={HOST}>
                <LatestTurnProvider latest>
                  <BlockView block={example.block} />
                </LatestTurnProvider>
              </BlockHostProvider>
            </div>
          ) : (
            <p className="kit-p text-muted-foreground">No example for this block right now.</p>
          )}
        </section>

        <p className="kit-small text-label-foreground max-w-[68ch]">
          Live from the content: each example is drawn by the same tool the agent calls, from the designer&apos;s own notes, and
          checked against the same schema before it renders.
        </p>
      </article>
    </div>
  );
}

/** The tools that draw the block, folded under a quiet label: the exact
 *  descriptions the model reads. */
function Instructions({ entry }: { entry: KitEntry }) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="flex flex-col gap-3">
      <CollapsibleTrigger
        className={cn(
          SECTION_LABEL,
          "on-hover:bg-ui-hover on-hover:text-foreground -ml-2 flex h-7 w-fit items-center gap-1 rounded-md px-2 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
        )}
      >
        Agent instructions
        <CaretRight className={cn("size-3.5 transition-transform duration-(--dur-fast)", open && "rotate-90")} aria-hidden />
      </CollapsibleTrigger>
      <CollapsibleContent>
        {entry.tools.length ? (
          <ul className="bg-card divide-border/60 border-border divide-y rounded-md border">
            {entry.tools.map((t) => (
              <li key={t.name} className="flex flex-col gap-1.5 p-5">
                <code className="text-foreground text-[13px] leading-5 font-semibold">{t.name}</code>
                <p className="kit-p text-muted-foreground text-pretty">{t.description}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="kit-p text-muted-foreground">No tool draws this block yet.</p>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}
