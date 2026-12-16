"use client";

import { useEffect, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import { AirTime } from "./thinking-indicators/air-time";

export type ThinkingIndicatorProps = {
  /** Lines shown in order, one per `cadence`; the last one holds. */
  stages?: string[];
  cadence?: number;
  /** Real progress: never show a stage earlier than this. */
  stage?: number;
  /** The drawing beside the label, 20px tall. Defaults to Air time, the
   *  mountain biker; the other candidates in ./thinking-indicators drop in
   *  here (see /lab/thinking). */
  mark?: ReactNode;
  className?: string;
};

export function ThinkingIndicator({
  stages = ["Thinking"],
  cadence = 1800,
  stage: floor = 0,
  mark,
  className,
}: ThinkingIndicatorProps) {
  const [ticked, setTicked] = useState(0);

  useEffect(() => {
    if (stages.length < 2) return;
    const timers = stages
      .slice(1)
      .map((_, i) => setTimeout(() => setTicked(i + 1), cadence * (i + 1)));
    return () => {
      timers.forEach(clearTimeout);
      setTicked(0);
    };
  }, [stages, cadence]);

  const index = Math.min(Math.max(ticked, floor), stages.length - 1);
  const label = stages[index] ?? stages[stages.length - 1];

  return (
    <div
      className={cn("text-muted-foreground flex items-center gap-2", className)}
      aria-live="polite"
      aria-busy="true"
    >
      <span className="flex h-5 min-w-5 shrink-0 items-center justify-center">{mark ?? <AirTime />}</span>
      <p key={label} className="body-sm anim-settle-in leading-5">
        <span className="text-shimmer">{label}</span>
      </p>
    </div>
  );
}
