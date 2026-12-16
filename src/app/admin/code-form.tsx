"use client";

import { useActionState } from "react";
import { Copy } from "@phosphor-icons/react";

import { Button } from "@/components/ds/buttons";
import { Field } from "@/components/ds/field";

import { createCode, type CodeFormState } from "./actions";

export function CodeForm({ origin }: { origin: string }) {
  const [state, action, pending] = useActionState<CodeFormState, FormData>(createCode, {});
  const link = state.code ? `${origin}/login?code=${state.code}` : null;
  return (
    <div className="flex flex-col gap-4">
      <form action={action} noValidate className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <Field label="Who it's for" name="label" placeholder="Linear" error={state.error} />
        <Field label="Note" optional name="note" placeholder="Staff Product Designer role" />
        <Button type="submit" size="md" disabled={pending}>
          {pending ? "Creating…" : "Create code"}
        </Button>
      </form>
      {link ? (
        <div className="bg-accent-tint border-accent-tint-border flex flex-wrap items-center gap-3 rounded-md border px-4 py-3">
          <span className="kit-p">
            <strong>{state.label}</strong>: <code>{state.code}</code>
          </span>
          <Button variant="ghost" size="xs" onClick={() => navigator.clipboard.writeText(link)} className="ml-auto">
            <Copy aria-hidden /> Copy share link
          </Button>
        </div>
      ) : null}
    </div>
  );
}
