"use client";

import { useLayoutEffect, useRef, useState } from "react";

import { Tooltip } from "@/components/ds/tooltip";
import { cn } from "@/lib/utils";

export function FadeText({
  text,
  tooltip,
  className,
  side = "top",
}: {
  text: string;

  tooltip?: string;
  className?: string;
  side?: "top" | "right" | "bottom" | "left";
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [cut, setCut] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setCut(el.scrollWidth > el.clientWidth + 1);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text]);
  const label = (
    <span
      ref={ref}
      className={cn(
        "block min-w-0 overflow-hidden whitespace-nowrap",
        cut && "[mask-image:linear-gradient(to_right,black_calc(100%_-_24px),transparent)]",
        className,
      )}
    >
      {text}
    </span>
  );
  const full = tooltip ?? text;
  return cut || full !== text ? (
    <Tooltip content={full} side={side} sideOffset={8}>
      {label}
    </Tooltip>
  ) : (
    label
  );
}
