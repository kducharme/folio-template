"use client";

import { useActionState, useState, useTransition } from "react";
import { ArrowCounterClockwise } from "@phosphor-icons/react";

import { Button } from "@/components/ds/buttons";
import { Field } from "@/components/ds/field";

import { createDemoAccount, resetDemoInbox, switchDemoScenario, type DemoState } from "./actions";

function Note({ state }: { state: DemoState }) {
  if (state.error) return <p className="kit-small text-danger-foreground">{state.error}</p>;
  if (state.note) return <p className="kit-small text-muted-foreground">{state.note}</p>;
  return null;
}

/** Switch the demo's company and role (research is copied when another
 *  invite at that company has a package), and reset its inbox. */
export function DemoControls({ company, role }: { company: string; role: string }) {
  const [state, action, switching] = useActionState<DemoState, FormData>(switchDemoScenario, {});
  const [reset, setReset] = useState<DemoState>({});
  const [resetting, start] = useTransition();
  return (
    <div className="flex flex-col gap-6">
      <form action={action} noValidate className="flex flex-col gap-3">
        <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <Field label="Company" name="company" defaultValue={company} placeholder="Linear" />
          <Field label="Role" name="role" defaultValue={role} placeholder="Principal Product Designer" />
          <Button type="submit" size="md" disabled={switching}>
            {switching ? "Switching…" : "Switch scenario"}
          </Button>
        </div>
        <p className="kit-small text-muted-foreground">
          When another invite at that company has a research package, the demo gets a copy. Otherwise it starts without
          one until your assistant sends one. Switching also resets the conversation.
        </p>
        <Note state={state} />
      </form>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="secondary"
          disabled={resetting}
          onClick={() => start(async () => setReset(await resetDemoInbox()))}
        >
          <ArrowCounterClockwise aria-hidden />
          {resetting ? "Resetting…" : "Reset conversation"}
        </Button>
        <Note state={reset} />
      </div>
    </div>
  );
}

/** Before the demo exists: create it now instead of on its first sign-in. */
export function CreateDemo() {
  const [state, setState] = useState<DemoState>({});
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="secondary" disabled={pending} onClick={() => start(async () => setState(await createDemoAccount()))}>
        {pending ? "Creating…" : "Create demo account"}
      </Button>
      <Note state={state} />
    </div>
  );
}
