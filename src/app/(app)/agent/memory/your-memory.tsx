"use client";

import { useOptimistic, useTransition } from "react";
import { Trash } from "@phosphor-icons/react";

import { IconButton, linkVariants } from "@/components/ds/buttons";
import { KIT_BODY, KIT_TITLE } from "@/components/ds/kit/kit-row";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

import { forgetEverything, forgetMemory, setOffRecord } from "./actions";

export type MemoryRow = { id: string; kind: string; note: string; when: string };

/** What the agent has saved about the signed-in visitor, theirs to delete,
 *  and the switch that stops it saving anything at all. */
export function YourMemory({ memories, offRecord }: { memories: MemoryRow[]; offRecord: boolean }) {
  const [pending, start] = useTransition();
  const [rows, drop] = useOptimistic(memories, (list, id: string | "all") =>
    id === "all" ? [] : list.filter((m) => m.id !== id),
  );
  const [off, setOff] = useOptimistic(offRecord);

  return (
    <div className="bg-card flex flex-col gap-4 rounded-md border p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h3 className={KIT_TITLE}>Off the record</h3>
          <p className="kit-p text-muted-foreground">
            I won&apos;t save anything about you or bring up earlier visits, and your questions
            won&apos;t feed what I learn. the designer can still see conversations in his logs.
          </p>
        </div>
        <Switch
          checked={off}
          aria-label="Off the record"
          disabled={pending}
          onCheckedChange={(v) =>
            start(async () => {
              setOff(v);
              await setOffRecord(v);
            })
          }
        />
      </div>

      <div className="border-t pt-4">
        {rows.length ? (
          <ul className="flex flex-col gap-2">
            {rows.map((m) => (
              <li key={m.id} className="flex items-start gap-3">
                <span className="kit-small text-muted-foreground w-16 shrink-0 pt-0.5">
                  {m.kind === "gap" ? "Couldn't answer" : "About you"}
                </span>
                <p className={cn(KIT_BODY, "min-w-0 flex-1")}>{m.note}</p>
                <span className="kit-small text-muted-foreground shrink-0 pt-0.5">{m.when}</span>
                <IconButton
                  size="28"
                  aria-label="Forget this"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      drop(m.id);
                      await forgetMemory(m.id);
                    })
                  }
                >
                  <Trash className="size-4" aria-hidden />
                </IconButton>
              </li>
            ))}
          </ul>
        ) : (
          <p className="kit-p text-muted-foreground">Nothing yet. I only save something when you tell me about yourself or ask what my notes don&apos;t cover.</p>
        )}
        {rows.length > 1 ? (
          <button
            type="button"
            disabled={pending}
            className={cn(linkVariants({ tone: "muted" }), "kit-small mt-4 font-semibold underline-offset-2 on-hover:underline")}
            onClick={() =>
              start(async () => {
                drop("all");
                await forgetEverything();
              })
            }
          >
            Forget everything
          </button>
        ) : null}
      </div>
    </div>
  );
}
