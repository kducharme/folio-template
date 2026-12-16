/* ── Shared pieces for the thinking marks ────────────────────────────────────
   Every mark is an outline drawing in currentColor (the indicator sets
   text-muted-foreground), 20px tall like the label's line, animated with CSS
   keyframes only. Coordinates are in viewBox units, which are pixels at the
   real size, so stroke weights read as written: 1.5 for the hero, 1.25 for
   supporting lines, 1 or less for texture.
   ─────────────────────────────────────────────────────────────────────────── */

/** The props every mark takes: the same slot as the indicator's track. */
export type ThinkingMarkProps = { className?: string };

/** Curves, named for what they do. */
export const EASE = {
  /** A pendulum, a roller, a sunrise: matches a sine wave between its extremes. */
  sine: "cubic-bezier(0.37, 0, 0.63, 1)",
  /** Thrown up and slowing at the top. */
  rise: "cubic-bezier(0.33, 1, 0.68, 1)",
  /** Falling and speeding up. */
  fall: "cubic-bezier(0.32, 0, 0.67, 0)",
  /** Lands a touch past and comes back. */
  settle: "cubic-bezier(0.34, 1.56, 0.64, 1)",
  out: "cubic-bezier(0.22, 1, 0.36, 1)",
} as const;

/**
 * `animation` for an endless loop. `at` starts it that many seconds in, so
 * parts sharing a clock can sit at different points of it. `--tm-t` shifts
 * every mark's clock at once; nothing in the app sets it, the lab does, to
 * freeze a chosen frame.
 */
export function loop(name: string, seconds: number, ease: string = "linear", at = 0) {
  return `animation: ${name} ${seconds}s ${ease} infinite; animation-delay: calc(var(--tm-t, 0s) - ${at}s);`;
}

export type Pose = {
  x?: number;
  y?: number;
  /** Degrees, clockwise. */
  r?: number;
  sx?: number;
  sy?: number;
  o?: number;
  /** The curve from this pose to the next. */
  ease?: string;
};

/**
 * Keyframes from a list of poses. Every pose writes the same transform list
 * (translate, rotate, scale) so neighbours always interpolate; opacity is
 * written only where a pose sets it.
 */
export function poses(name: string, frames: [number | number[], Pose][]) {
  const body = frames
    .map(([at, p]) => {
      const pct = (Array.isArray(at) ? at : [at]).map((n) => `${n}%`).join(", ");
      const t = `translate(${p.x ?? 0}px, ${p.y ?? 0}px) rotate(${p.r ?? 0}deg) scale(${p.sx ?? 1}, ${p.sy ?? 1})`;
      const o = p.o === undefined ? "" : ` opacity: ${p.o};`;
      const e = p.ease ? ` animation-timing-function: ${p.ease};` : "";
      return `  ${pct} { transform: ${t};${o}${e} }`;
    })
    .join("\n");
  return `@keyframes ${name} {\n${body}\n}`;
}

/**
 * A mark's stylesheet. `calm` returns the reduced-motion rules for a selector
 * prefix: they apply under prefers-reduced-motion, and under any
 * `[data-calm]` ancestor so the lab can show them without changing the OS.
 */
export function sheet(css: string, calm: (scope: string) => string) {
  return `${css}
@media (prefers-reduced-motion: reduce) {
${calm("")}
}
${calm("[data-calm] ")}`;
}

function hash(text: string) {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/** React hoists this into <head> once, however many copies of a mark render. */
export function MarkStyle({ id, css }: { id: string; css: string }) {
  return (
    <style href={`thinking-mark-${id}-${hash(css)}`} precedence="default">
      {css}
    </style>
  );
}
