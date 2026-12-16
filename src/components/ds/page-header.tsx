import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** A page's title row: the name in the display serif, a line of context under
 *  it, an optional row under that (tags), and any actions on the right. */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  footer,
  wide = false,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** A row under the description, such as tags. */
  footer?: ReactNode;
  /** Let the description run the full width of the page instead of a reading measure. */
  wide?: boolean;
  className?: string;
}) {
  return (
    <header className={cn("flex min-w-0 items-start justify-between gap-6", className)}>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {eyebrow ? <div className="kit-small text-muted-foreground">{eyebrow}</div> : null}
        <h1 className="kit-display text-foreground text-balance">{title}</h1>
        {description ? (
          <p className={cn("kit-p text-muted-foreground text-pretty", !wide && "max-w-[60ch]")}>{description}</p>
        ) : null}
        {footer ? <div className="mt-2">{footer}</div> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </header>
  );
}
