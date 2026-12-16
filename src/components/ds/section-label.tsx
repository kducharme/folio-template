import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export const SECTION_LABEL = "text-label-foreground body-xs font-semibold";

export function SectionLabel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <h3 className={cn(SECTION_LABEL, className)}>{children}</h3>;
}
