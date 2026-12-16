"use client";

import { useActionState } from "react";

import { Button } from "@/components/ds/buttons";
import { Field } from "@/components/ds/field";

import { saveSetup, type SetupState } from "./actions";

export function SetupForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<SetupState, FormData>(saveSetup, {});
  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <Field
        label="Password"
        name="password"
        type="password"
        autoFocus
        hint="You'll type this at the sign-in page, and at Admin unless you set a second one below."
        error={state.error}
      />
      <Field label="Different admin password" name="admin" type="password" optional hint="Leave blank to use the same password." />
      <Button type="submit" size="md" disabled={pending} className="w-full">
        {pending ? "Saving…" : "Save and continue"}
      </Button>
    </form>
  );
}
