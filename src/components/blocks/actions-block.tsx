"use client";

import { SuggestionChip } from "@/components/ds/suggestion-chip";
import { track } from "@/lib/track-client";

import { ActionRow } from "./block-actions";
import { useBlockHost, useLatestTurn } from "./block-host";
import type { BlockOf } from "./schema";

/** Suggested next steps as chips: three at most, wrapping to a second row
 *  when they must. Labels show in full (the prompt keeps them short). Only
 *  the latest turn's chips stay on screen, so a tap can't fire an old set.
 *  A set with links keeps its buttons. */
export function ActionsBlock({ block }: { block: BlockOf<"actions"> }) {
  const host = useBlockHost();
  const latest = useLatestTurn();
  const prompts = block.items.flatMap((a) => (a.type === "prompt" ? [{ label: a.label, prompt: a.prompt ?? a.label }] : []));
  if (prompts.length !== block.items.length || !host.sendPrompt) return <ActionRow actions={block.items} />;
  if (!latest) return null;

  return (
    <div className="flex flex-wrap gap-2">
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
