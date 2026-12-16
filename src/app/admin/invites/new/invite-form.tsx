"use client";

import { useActionState } from "react";

import { Button } from "@/components/ds/buttons";
import { Field, FieldArea } from "@/components/ds/field";
import type { InviteDraft } from "@/lib/invite-link";

import { createInviteFromForm, type InviteFormState } from "./actions";

export function InviteForm({ draft, projects }: { draft: InviteDraft; projects: { slug: string; title: string }[] }) {
  const [state, action, pending] = useActionState<InviteFormState, FormData>(createInviteFromForm, {});
  if (state.url && state.password) {
    return (
      <div className="flex flex-col gap-4">
        <p className="kit-p">The invite is ready. Copy both. The password is shown only this once.</p>
        <p className="kit-small text-muted-foreground break-all">
          Link
          <br />
          <a href={state.url} className="text-foreground underline-offset-2 hover:underline">{state.url}</a>
        </p>
        <p className="kit-small">
          Password
          <br />
          <code className="text-[15px]">{state.password}</code>
        </p>
        <p className="kit-small text-muted-foreground">Send the link and the password in a private message. The link alone does not sign them in.</p>
      </div>
    );
  }
  return (
    <form action={action} noValidate className="flex max-w-xl flex-col gap-4">
      <Field label="Their name" name="name" defaultValue={draft.name} required />
      <Field label="Email" name="email" type="email" optional defaultValue={draft.email} />
      <Field label="Company" name="company" optional defaultValue={draft.company} />
      <Field label="Role" name="role" optional defaultValue={draft.role} />
      <Field label="Job posting" name="jobUrl" type="url" optional defaultValue={draft.jobUrl} />
      <Field label="Company site" name="companyUrl" type="url" optional defaultValue={draft.companyUrl} />
      <Field label="LinkedIn" name="linkedin" type="url" optional defaultValue={draft.linkedin} />
      <FieldArea label="Welcome they'll see" name="welcome" optional rows={4} defaultValue={draft.welcome} hint="Shown on their sign-in page. First person, in your voice." />
      <Field
        label="Case studies to lead with"
        name="projects"
        optional
        defaultValue={draft.projects.join(", ")}
        hint={projects.length ? `Slugs: ${projects.map((project) => project.slug).join(", ")}` : "Comma-separated project slugs."}
      />
      <FieldArea label="Private note" name="notes" optional rows={3} defaultValue={draft.notes} hint="Only you see this. It is not shown to them." />
      {state.error ? <p className="kit-small text-danger-foreground">{state.error}</p> : null}
      <Button type="submit" disabled={pending} className="w-fit">
        {pending ? "Creating…" : "Create invite"}
      </Button>
    </form>
  );
}
