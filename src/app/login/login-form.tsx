"use client";

import { useActionState, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, WarningCircle } from "@phosphor-icons/react";

import { Button } from "@/components/ds/buttons";
import { Field } from "@/components/ds/field";

import Link from "next/link";

import { passwordFromHash } from "@/lib/magic-link";

import { login, type LoginField, type LoginState } from "./actions";
import { PREVIEW_ASK_EVENT } from "./agent-preview";

type Errors = Partial<Record<LoginField, string>>;

/** The same checks the server makes, run first so feedback is instant. The
 *  form is `noValidate`: the browser's own bubbles never appear. */
function check(data: FormData): Errors {
  const errors: Errors = {};
  if (!String(data.get("name") ?? "").trim()) errors.name = "Tell me your name so I know who's visiting.";
  if (!String(data.get("password") ?? "")) errors.password = "Enter the access password.";
  const email = String(data.get("email") ?? "").trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "That email doesn't look right.";
  return errors;
}

const ORDER: LoginField[] = ["name", "password", "email", "company"];

function focusFirst(form: HTMLFormElement | null, errs: Errors) {
  const first = ORDER.find((k) => errs[k]);
  if (first) form?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
}

export type LoginDefaults = { name?: string; email?: string; company?: string };

/** `code` arrives from a share link (/login?code=…) and fills the password.
 *  `defaults` come from a personal link (/i/<slug>): their name and details,
 *  filled in, and `slug` ties the sign-in to that link (its password, its
 *  rate limit). `source` is a ?ref= or ?utm_source= tag; without one,
 *  the browser's referrer says where the visitor came from. */
export function LoginForm({
  next,
  code,
  source,
  slug,
  defaults = {},
  openDemo = false,
}: {
  next?: string;
  code?: string;
  source?: string;
  slug?: string;
  defaults?: LoginDefaults;
  /** When true, show a passwordless demo entry link (/demo). */
  openDemo?: boolean;
}) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  const [errors, setErrors] = useState<Errors>({});
  const [filledFromLink, setFilledFromLink] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const refInput = useRef<HTMLInputElement>(null);
  const askInput = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const v = { ...defaults, ...state.values };

  /* A shared link can put the password in the fragment (#k=). Read it,
     fill the field, and drop the fragment before the page is painted.
     A key that is not an invite password leaves the field empty. */
  useLayoutEffect(() => {
    if (!slug) return;
    const key = passwordFromHash(window.location.hash);
    if (window.location.hash) {
      const path = window.location.pathname + window.location.search;
      window.history.replaceState(window.history.state, "", path);
    }
    if (key && passwordRef.current && !passwordRef.current.value) {
      passwordRef.current.value = key;
      setFilledFromLink(true);
    }
  }, [slug]);

  /* A question asked in the preview beside the form: carried through
     sign-in, so the chat opens by answering it. */
  useEffect(() => {
    const onAsk = (e: Event) => {
      if (askInput.current) askInput.current.value = String((e as CustomEvent<string>).detail ?? "");
    };
    window.addEventListener(PREVIEW_ASK_EVENT, onAsk);
    return () => window.removeEventListener(PREVIEW_ASK_EVENT, onAsk);
  }, []);

  useEffect(() => {
    if (refInput.current && !source && document.referrer) refInput.current.value = document.referrer;
  }, [source]);

  /* A server answer replaces whatever the client last said. */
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

  /* Typing in a field clears its own error, and only its own. */
  const clear = (field: LoginField) => () =>
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));

  return (
    <form ref={formRef} action={action} onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <input type="hidden" name="next" value={next ?? ""} />
      <input ref={refInput} type="hidden" name="ref" defaultValue={source ?? ""} />
      <input ref={askInput} type="hidden" name="ask" defaultValue="" />
      {slug ? <input type="hidden" name="slug" value={slug} /> : null}
      <Field
        label="Your name"
        name="name"
        autoComplete="name"
        autoFocus={!defaults.name}
        defaultValue={v.name}
        error={errors.name}
        onInput={clear("name")}
      />
      <Field
        ref={passwordRef}
        label="Access password"
        name="password"
        type="password"
        autoComplete="current-password"
        autoFocus={!slug && !!defaults.name}
        hint={filledFromLink || code ? "Filled in from your link." : "It came with the link I sent you."}
        defaultValue={code}
        error={errors.password}
        onInput={clear("password")}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Email"
          optional
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={v.email}
          error={errors.email}
          onInput={clear("email")}
        />
        <Field
          label="Company"
          optional
          name="company"
          autoComplete="organization"
          defaultValue={v.company}
          error={errors.company}
          onInput={clear("company")}
        />
      </div>

      {state.error ? (
        <p role="alert" className="text-danger-foreground kit-p flex items-start gap-2">
          <WarningCircle className="mt-[3px] size-4 shrink-0" aria-hidden />
          {state.error}
        </p>
      ) : null}

      <Button type="submit" size="md" disabled={pending} className="mt-2 w-full">
        {pending ? "Signing in…" : "Sign in"}
        {!pending ? <ArrowRight className="size-4" aria-hidden /> : null}
      </Button>
      {openDemo ? (
        <p className="kit-small text-muted-foreground mt-4 text-center">
          <Link href="/demo" className="text-foreground font-medium underline-offset-2 hover:underline">
            Try the open demo
          </Link>
          <span> — no password required</span>
        </p>
      ) : null}
    </form>
  );
}
