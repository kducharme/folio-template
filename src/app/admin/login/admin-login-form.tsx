"use client";

import { useActionState } from "react";

import { Button } from "@/components/ds/buttons";
import { Field } from "@/components/ds/field";

import { adminLogin } from "./actions";

export function AdminLoginForm({ next = "/admin" }: { next?: string }) {
  const [state, action, pending] = useActionState(adminLogin, {});
  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <Field label="Admin password" name="password" type="password" autoFocus error={state.error} />
      <Button type="submit" size="md" disabled={pending} className="w-full">
        {pending ? "Checking…" : "Open admin"}
      </Button>
    </form>
  );
}
