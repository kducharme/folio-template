"use client";

import { useEffect, useState, type ReactNode } from "react";

import { ThinkingIndicator } from "@/components/ds/thinking-indicator";
import { Switch } from "@/components/ui/switch";

/* The chat's own stages. */
const STAGES = ["Thinking", "Checking my notes", "Putting it together"];
const CADENCE = 1800;

/** The real indicator with a candidate mark, its stages starting over once
 *  the last has held for a beat, so the preview keeps moving like a reply. */
export function StageLoop({ mark }: { mark?: ReactNode }) {
  const [stages, setStages] = useState(STAGES);
  useEffect(() => {
    /* A fresh array restarts the indicator's stage timers without remounting
       the mark, so its animation runs on uninterrupted. */
    const id = setInterval(() => setStages([...STAGES]), CADENCE * (STAGES.length + 1));
    return () => clearInterval(id);
  }, []);
  return <ThinkingIndicator stages={stages} cadence={CADENCE} mark={mark} />;
}

/* Reduced motion here mirrors what globals.css does for the label under the
   OS setting; the marks carry their own [data-calm] rules. */
const LAB_CSS = `
[data-calm] .text-shimmer { animation: none; background: none; color: var(--muted-foreground); }
[data-calm] .anim-settle-in { animation: none; }
[data-paused] svg * { animation-play-state: paused !important; }
`;

/** Switches for previewing the reduced-motion fallbacks and freezing a frame. */
export function LabControls({ children }: { children: ReactNode }) {
  const [calm, setCalm] = useState(false);
  const [paused, setPaused] = useState(false);
  return (
    <div className="flex flex-col gap-6" data-calm={calm ? "" : undefined} data-paused={paused ? "" : undefined}>
      <style>{LAB_CSS}</style>
      <div className="flex flex-wrap items-center gap-6">
        <label className="kit-small text-muted-foreground flex items-center gap-2">
          <Switch checked={calm} onCheckedChange={setCalm} size="sm" />
          Reduced motion
        </label>
        <label className="kit-small text-muted-foreground flex items-center gap-2">
          <Switch checked={paused} onCheckedChange={setPaused} size="sm" />
          Pause
        </label>
      </div>
      {children}
    </div>
  );
}
