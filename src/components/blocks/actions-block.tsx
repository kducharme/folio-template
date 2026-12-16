"use client";

import { SuggestionChip } from "@/components/ds/suggestion-chip";
import { track } from "@/lib/track-client";
import { cn } from "@/lib/utils";

import { ActionRow } from "./block-actions";
import { useBlockHost, useLatestTurn } from "./block-host";
import type { BlockOf } from "./schema";

/** Suggested next steps as chips: three at most, wrapping to a second row
 *  when they must. Labels show in full (the prompt keeps them short). An
 *  older turn's chips dim so only the latest set invites a click. A set with
 *  links keeps its buttons. */
export function ActionsBlock({ block }: { block: BlockOf<"actions"> }) {
  const host = useBlockHost();
  const latest = useLatestTurn();
  const prompts = block.items.flatMap((a) => (a.type === "prompt" ? [{ label: a.label, prompt: a.prompt ?? a.label }] : []));
  if (prompts.length !== block.items.length || !host.sendPrompt) return <ActionRow actions={block.items} />;

  return (
    <div className={cn("flex flex-wrap gap-2 transition-opacity", !latest && "opacity-60 hover:opacity-100")}>
      {prompts.slice(0, 3).map((a) => (
        <SuggestionChip
          key={a.prompt}
          label={a.label}
          onSelect={() => {
            track("chip_clicked", { label: a.label, prompt: a.prompt });
            host.sendPrompt?.(a.prompt);
          }}
        />
      ))}
    </div>
  );
}
