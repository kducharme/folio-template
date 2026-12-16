import type { ReactNode } from "react";
import { CheckCircle, Info, Warning, WarningOctagon } from "@phosphor-icons/react/ssr";

import { cn } from "@/lib/utils";

import { KIT_BODY, KIT_TITLE } from "./kit-row";

export type KitAlertTone = "info" | "caution" | "conflict" | "success";

const TONES: Record<
  KitAlertTone,
  { icon: typeof Info; rule: string; mark: string }
> = {
  info: {
    icon: Info,
    rule: "border-pill-info-dot",
    mark: "text-pill-info-ink",
  },
  caution: {
    icon: Warning,
    rule: "border-pill-warning-dot",
    mark: "text-pill-warning-ink",
  },
  conflict: {
    icon: WarningOctagon,
    rule: "border-pill-danger-dot",
    mark: "text-pill-danger-ink",
  },
  success: {
    icon: CheckCircle,
    rule: "border-pill-success-dot",
    mark: "text-pill-success-ink",
  },
};

export function KitAlert({
  tone = "info",
  title,
  body,
  children,
  className,
}: {
  tone?: KitAlertTone;
  title?: ReactNode;
  body?: ReactNode;

  children?: ReactNode;
  className?: string;
}) {
  const t = TONES[tone];
  const Icon = t.icon;
  return (
    <div
      role={tone === "conflict" ? "alert" : "note"}
      className={cn("flex min-w-0 gap-3 border-l-2 py-1 pl-4", t.rule, className)}
    >

      <span className="flex h-[22px] w-4 shrink-0 items-center justify-center">
        <Icon className={cn("size-4", t.mark)} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        {title ? <p className={KIT_TITLE}>{title}</p> : null}
        {body ? (

          <p className={cn(KIT_BODY, title ? "mt-2" : "text-foreground")}>{body}</p>
        ) : null}
        {children ? <div className="mt-4">{children}</div> : null}
      </div>
    </div>
  );
}
