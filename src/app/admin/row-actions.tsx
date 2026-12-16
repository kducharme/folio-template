"use client";

import { useState, useTransition } from "react";

import { Button, buttonVariants } from "@/components/ds/buttons";

import { review, revokeCode, runLearnings, setBlocked, toggleLearning } from "./actions";

const BTN = buttonVariants({ variant: "quiet", size: "xs" });

export function RevokeButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} className={BTN} onClick={() => start(() => revokeCode(id))}>
      Revoke
    </button>
  );
}

export function BlockButton({ id, blocked }: { id: string; blocked: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} className={BTN} onClick={() => start(() => setBlocked(id, !blocked))}>
      {blocked ? "Unblock" : "Block"}
    </button>
  );
}

export function ReviewButtons({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <span className="flex justify-end gap-1">
      <button type="button" disabled={pending} className={`${BTN} text-foreground`} onClick={() => start(() => review(id, true))}>
        Approve
      </button>
      <button type="button" disabled={pending} className={BTN} onClick={() => start(() => review(id, false))}>
        Reject
      </button>
    </span>
  );
}

export function LearningToggle({ id, active }: { id: string; active: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} className={BTN} onClick={() => start(() => toggleLearning(id, !active))}>
      {active ? "Turn off" : "Turn on"}
    </button>
  );
}

export function RunLearnings() {
  const [pending, start] = useTransition();
  const [note, setNote] = useState<string | null>(null);
  return (
    <span className="flex items-center gap-3">
      {note ? <span className="kit-small text-muted-foreground">{note}</span> : null}
      <Button
        variant="secondary"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await runLearnings();
            setNote("skipped" in r ? r.skipped : `Read ${r.read} questions, proposed ${r.proposed}.`);
          })
        }
      >
        {pending ? "Reading questions…" : "Run now"}
      </Button>
    </span>
  );
}
