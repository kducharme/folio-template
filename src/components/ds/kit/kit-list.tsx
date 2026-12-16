"use client";

import type { ReactNode } from "react";

import { SectionLabel } from "@/components/ds/section-label";
import { cn } from "@/lib/utils";

import { KIT_BODY, KIT_ROWS, KIT_TITLE } from "./kit-row";

export function KitHeader({
  label,
  title,
  subtitle,
  className,
}: {
  label?: ReactNode;
  title?: ReactNode;
  subtitle?: ReactNode;
  className?: string;
}) {
  if (!label && !title && !subtitle) return null;
  return (
    <div className={cn("flex min-w-0 flex-col", className)}>
      {label ? <SectionLabel>{label}</SectionLabel> : null}
      {title ? (
        <h3 className={cn(KIT_TITLE, "text-pretty", label ? "mt-3" : undefined)} data-block-title>{title}</h3>
      ) : null}
      {subtitle ? (
        <p className={cn(KIT_BODY, title ? "mt-2" : label ? "mt-3" : undefined)}>
          {subtitle}
        </p>
      ) : null}
    </div>
  );
}

export function KitList({
  label,
  title,
  subtitle,
  children,
  as = "div",
  className,
  bandClassName,
}: {

  label?: ReactNode;

  title?: ReactNode;
  subtitle?: ReactNode;

  children: ReactNode;

  as?: "div" | "ul" | "ol";
  className?: string;
  bandClassName?: string;
}) {
  const Band = as;
  const headed = Boolean(label || title || subtitle);
  return (
    <section className={cn("flex min-w-0 flex-col", className)}>
      <KitHeader label={label} title={title} subtitle={subtitle} />
      <Band
        className={cn(
          KIT_ROWS,
          "min-w-0",

          headed && (title || subtitle ? "mt-4" : "mt-3"),
          bandClassName,
        )}
      >
        {children}
      </Band>
    </section>
  );
}
