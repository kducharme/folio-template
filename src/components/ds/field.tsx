import { useId, type ComponentProps, type ReactNode } from "react";
import { WarningCircle } from "@phosphor-icons/react/ssr";

import { cn } from "@/lib/utils";

export const FIELD_INPUT =
  "border-input bg-background text-foreground placeholder:text-placeholder-foreground focus-visible:border-ring focus-visible:ring-ring/25 aria-invalid:border-danger-foreground/60 aria-invalid:focus-visible:ring-danger-foreground/20 h-11 w-full min-w-0 rounded-md border px-3 text-base transition-colors outline-none focus-visible:ring-3 md:h-9 md:text-sm";

/** The label above a field, with its optional mark. */
function FieldLabel({ htmlFor, label, optional }: { htmlFor: string; label: ReactNode; optional?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="body-xs-semibold text-foreground flex items-baseline gap-1.5">
      {label}
      {optional ? <span className="text-label-foreground font-medium">Optional</span> : null}
    </label>
  );
}

/** The hint under a field, or the error that replaces it. */
function FieldNote({ id, hint, error }: { id: string; hint?: ReactNode; error?: string }) {
  const note = error ?? hint;
  if (!note) return null;
  return (
    <span
      id={id}
      role={error ? "alert" : undefined}
      className={cn("kit-small flex items-start gap-1.5", error ? "text-danger-foreground anim-settle-in" : "text-muted-foreground")}
    >
      {error ? <WarningCircle className="mt-px size-3.5 shrink-0" aria-hidden /> : null}
      {note}
    </span>
  );
}

/** A labelled input: label above, optional "Optional" mark, and below it
 *  either the hint or, when there is one, the error that replaces it. The
 *  error is ours, never the browser's validation bubble. */
export function Field({
  label,
  optional,
  hint,
  error,
  className,
  ...input
}: {
  label: ReactNode;
  optional?: boolean;
  hint?: ReactNode;
  error?: string;
} & ComponentProps<"input">) {
  const id = useId();
  const noteId = `${id}-note`;
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <FieldLabel htmlFor={id} label={label} optional={optional} />
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ?? hint ? noteId : undefined}
        className={FIELD_INPUT}
        {...input}
      />
      <FieldNote id={noteId} hint={hint} error={error} />
    </div>
  );
}

/** Field, for a few lines of text. */
export function FieldArea({
  label,
  optional,
  hint,
  error,
  className,
  ...area
}: {
  label: ReactNode;
  optional?: boolean;
  hint?: ReactNode;
  error?: string;
} & ComponentProps<"textarea">) {
  const id = useId();
  const noteId = `${id}-note`;
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <FieldLabel htmlFor={id} label={label} optional={optional} />
      <textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ?? hint ? noteId : undefined}
        className={cn(FIELD_INPUT, "h-auto resize-none py-2 leading-5")}
        {...area}
      />
      <FieldNote id={noteId} hint={hint} error={error} />
    </div>
  );
}
