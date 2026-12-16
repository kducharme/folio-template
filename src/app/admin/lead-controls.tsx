"use client";

import { useActionState, useState, useTransition } from "react";
import { ArrowsClockwise, PencilSimple, Trash } from "@phosphor-icons/react";

import { Button, buttonVariants } from "@/components/ds/buttons";
import { FIELD_INPUT } from "@/components/ds/field";
import type { Finding } from "@/lib/research/package";
import { cn } from "@/lib/utils";

import { deleteFinding, regenerateInboxFor, saveFinding, type LeadActionState } from "./lead-actions";

const BTN = buttonVariants({ variant: "quiet", size: "xs" });

function Note({ state }: { state: LeadActionState }) {
  if (state.error) return <p className="kit-small text-danger-foreground">{state.error}</p>;
  if (state.note) return <p className="kit-small text-muted-foreground">{state.note}</p>;
  return null;
}

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

/** One finding: its text, source and confidence, with edit and delete. Low
 *  confidence findings are kept but never reach the agent. */
export function FindingRow({ inviteId, finding, used }: { inviteId: string; finding: Finding; used: boolean }) {
  const [editing, setEditing] = useState(false);
  const [state, action, saving] = useActionState<LeadActionState, FormData>(
    async (prev, data) => {
      const r = await saveFinding(inviteId, finding.id, prev, data);
      if (r.ok) setEditing(false);
      return r;
    },
    {},
  );
  const [deleting, start] = useTransition();
  const [removed, setRemoved] = useState<LeadActionState>({});

  if (editing) {
    return (
      <li className="flex flex-col gap-2 py-3">
        <form action={action} className="flex flex-col gap-2">
          <textarea name="finding" defaultValue={finding.finding} rows={3} className={cn(FIELD_INPUT, "h-auto py-2 leading-5")} aria-label="Finding" />
          <div className="grid gap-2 sm:grid-cols-[1fr_120px_auto_auto]">
            <input name="sourceUrl" defaultValue={finding.sourceUrl} className={FIELD_INPUT} aria-label="Source URL" />
            <input
              name="confidence"
              type="number"
              min={0}
              max={100}
              defaultValue={Math.round(finding.confidence * 100)}
              className={FIELD_INPUT}
              aria-label="Confidence, 0 to 100"
            />
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </form>
        <Note state={state} />
      </li>
    );
  }

  return (
    <li className={cn("flex items-start gap-3 py-3", !used && "opacity-60")}>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-[13px] leading-5 text-pretty">{finding.finding}</p>
        <p className="kit-small text-muted-foreground flex flex-wrap items-center gap-x-2">
          <a href={finding.sourceUrl} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
            {host(finding.sourceUrl)}
          </a>
          <span aria-hidden>·</span>
          <span className="tabular-nums">{Math.round(finding.confidence * 100)}% confident</span>
          {!used ? (
            <>
              <span aria-hidden>·</span>
              <span>Too uncertain for the agent</span>
            </>
          ) : null}
        </p>
        <Note state={removed} />
      </div>
      <span className="flex shrink-0 gap-1">
        <button type="button" className={BTN} onClick={() => setEditing(true)} aria-label="Edit finding">
          <PencilSimple aria-hidden />
        </button>
        <button
          type="button"
          className={BTN}
          disabled={deleting}
          aria-label="Delete finding"
          onClick={() => start(async () => setRemoved(await deleteFinding(inviteId, finding.id)))}
        >
          <Trash aria-hidden />
        </button>
      </span>
    </li>
  );
}

/** The inbox written again from the research, touching only unopened items. */
export function RegenerateInbox({ inviteId }: { inviteId: string }) {
  const [state, setState] = useState<LeadActionState>({});
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="secondary" size="sm" disabled={pending} onClick={() => start(async () => setState(await regenerateInboxFor(inviteId)))}>
        <ArrowsClockwise aria-hidden />
        {pending ? "Regenerating…" : "Regenerate inbox"}
      </Button>
      <Note state={state} />
    </div>
  );
}
