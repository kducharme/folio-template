"use client";

import { useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle, WarningCircle } from "@phosphor-icons/react";

import { Button } from "@/components/ds/buttons";
import { Field, FieldArea } from "@/components/ds/field";

import { requestAccess, type RequestField, type RequestState } from "./actions";

type Errors = Partial<Record<RequestField, string>>;

/** The same checks the server makes, first, so feedback is instant. */
function check(data: FormData): Errors {
  const errors: Errors = {};
  const val = (k: string) => String(data.get(k) ?? "").trim();
  if (!val("name")) errors.name = "Tell me your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val("email"))) errors.email = "That email doesn't look right.";
  if (!val("company")) errors.company = "Which company are you with?";
  if (!val("role")) errors.role = "What's your role there?";
  return errors;
}

const ORDER: RequestField[] = ["name", "email", "company", "role", "linkedin", "message"];

function focusFirst(form: HTMLFormElement | null, errs: Errors) {
  const first = ORDER.find((k) => errs[k]);
  if (first) form?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
}

/** The request: who they are and, if they like, what they're hiring for.
 *  Once sent, the form gives way to a thank-you. */
export function RequestForm() {
  const [state, action, pending] = useActionState<RequestState, FormData>(requestAccess, {});
  const [errors, setErrors] = useState<Errors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const v = state.values ?? {};

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mirror the action's result
    setErrors(state.fieldErrors ?? {});
    focusFirst(formRef.current, state.fieldErrors ?? {});
  }, [state]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    const errs = check(new FormData(e.currentTarget));
    if (Object.keys(errs).length) {
      e.preventDefault();
      setErrors(errs);
      focusFirst(e.currentTarget, errs);
    }
  }

  const clear = (field: RequestField) => () => setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));

  if (state.sent) {
    return (
      <div role="status" className="anim-settle-in flex flex-col items-start gap-4">
        <span className="bg-tag-teal text-tag-teal-ink flex size-10 items-center justify-center rounded-full" aria-hidden>
          <CheckCircle className="size-5" />
        </span>
        <div className="flex flex-col gap-2">
          <h2 className="kit-h2">Thanks — the designer will be in touch.</h2>
          <p className="kit-p text-muted-foreground text-pretty">
            Look out for a message at <span className="text-foreground font-medium">{state.sent.email}</span>.
          </p>
        </div>
      </div>
    );
  }

  return (
    <form ref={formRef} action={action} onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {/* The honeypot: hidden from people and from assistive tech. */}
      <div aria-hidden className="absolute -left-[10000px] h-px w-px overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name" name="name" autoComplete="name" defaultValue={v.name} error={errors.name} onInput={clear("name")} />
        <Field
          label="Work email"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={v.email}
          error={errors.email}
          onInput={clear("email")}
        />
        <Field
          label="Company"
          name="company"
          autoComplete="organization"
          defaultValue={v.company}
          error={errors.company}
          onInput={clear("company")}
        />
        <Field
          label="Your role"
          name="role"
          autoComplete="organization-title"
          defaultValue={v.role}
          error={errors.role}
          onInput={clear("role")}
        />
      </div>
      <Field
        label="LinkedIn"
        optional
        name="linkedin"
        type="url"
        inputMode="url"
        placeholder="linkedin.com/in/…"
        defaultValue={v.linkedin}
        error={errors.linkedin}
        onInput={clear("linkedin")}
      />
      <FieldArea
        label="What are you hiring for?"
        optional
        name="message"
        rows={3}
        maxLength={1000}
        defaultValue={v.message}
        error={errors.message}
        onInput={clear("message")}
      />

      {state.error ? (
        <p role="alert" className="text-danger-foreground kit-p flex items-start gap-2">
          <WarningCircle className="mt-[3px] size-4 shrink-0" aria-hidden />
          {state.error}
        </p>
      ) : null}

      <Button type="submit" size="md" disabled={pending} className="mt-2 w-full">
        {pending ? "Sending…" : "Request access"}
        {!pending ? <ArrowRight className="size-4" aria-hidden /> : null}
      </Button>
    </form>
  );
}
