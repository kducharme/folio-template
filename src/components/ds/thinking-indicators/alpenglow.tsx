import { useId } from "react";

import { cn } from "@/lib/utils";

import { EASE, loop, MarkStyle, sheet, type ThinkingMarkProps } from "./shared";

/* ── Alpenglow ────────────────────────────────────────────────────────────────
   Two peaks and a day going by over them. The sun climbs out from behind the
   left shoulder, crosses, and sets behind the right peak; the moon follows
   with a few stars. At sunrise and sunset the snowline catches the light,
   which is what alpenglow is. Sun and glow use the link ink: the accent,
   lifted in dark mode where the raw accent would sink into the ground. The
   sky is clipped to the ridge, so the sun and moon really go behind the
   mountains.
   ─────────────────────────────────────────────────────────────────────────── */
const DAY = 4.8;
/* Sun and moon ride half an ellipse: they rise behind the left slope, top out
   here, and set behind the right one. At rest they sit at the top. */
const TOP = { x: 12, y: 4.6 };
const SPAN = 8;
const DROP = 15;

const RIDGE: [number, number][] = [
  [1, 18],
  [4.6, 13],
  [5.8, 13.6],
  [8.6, 6.6],
  [12.4, 12.6],
  [13.4, 11.8],
  [16.6, 9.2],
  [23, 18],
];
const ridgePath = `M${RIDGE.map(([x, y]) => `${x} ${y}`).join(" L")}`;
/* The sky: everything above the ridge, lifted a touch so the sun's edge
   tucks behind the line instead of crossing it. */
const skyPath = `M0 0 H24 V18 L${[...RIDGE]
  .reverse()
  .map(([x, y]) => `${x} ${y - 0.9}`)
  .join(" L")} L0 18 Z`;
/* A crescent on the same spot: an outer arc and an inner one. */
const MOON = `M${TOP.x + 0.86} ${TOP.y - 1.69} A1.9 1.9 0 1 0 ${TOP.x + 1.68} ${TOP.y + 0.89} A1.5 1.5 0 0 1 ${TOP.x + 0.86} ${TOP.y - 1.69} Z`;
const SNOW = "M7.25 9.95 Q7.9 10.75 8.6 10.05 Q9.3 10.75 10.05 9.95";

function rays(n: number, from: number, to: number) {
  return Array.from({ length: n }, (_, i) => {
    const a = (Math.PI * 2 * i) / n;
    const p = (r: number) => `${(TOP.x + r * Math.cos(a)).toFixed(2)} ${(TOP.y + r * Math.sin(a)).toFixed(2)}`;
    return `M${p(from)} L${p(to)}`;
  }).join(" ");
}

/* x eases across like a cosine, y rises and falls like a sine: together, an
   arc. The sun takes the first half of the day, the moon the second. */
const SINE_OUT = "cubic-bezier(0.61, 1, 0.88, 1)";
const SINE_IN = "cubic-bezier(0.12, 0, 0.39, 0)";

const CSS = sheet(
  `
.tm-glow .sun-x { ${loop("tm-glow-x", DAY)} }
.tm-glow .sun-y { ${loop("tm-glow-y", DAY)} }
.tm-glow .moon-x { ${loop("tm-glow-x", DAY, "linear", DAY / 2)} }
.tm-glow .moon-y { ${loop("tm-glow-y", DAY, "linear", DAY / 2)} }
.tm-glow .alpenglow { opacity: 0; ${loop("tm-glow-alpenglow", DAY)} }
.tm-glow .star { opacity: 0; ${loop("tm-glow-star", DAY)} }
.tm-glow .star:nth-of-type(2) { animation-delay: calc(var(--tm-t, 0s) - 0.2s); }
.tm-glow .star:nth-of-type(3) { animation-delay: calc(var(--tm-t, 0s) - 0.4s); }

@keyframes tm-glow-x {
  0% { transform: translateX(${-SPAN}px); animation-timing-function: ${EASE.sine}; }
  50%, 100% { transform: translateX(${SPAN}px); }
}
@keyframes tm-glow-y {
  0% { transform: translateY(${DROP}px); animation-timing-function: ${SINE_OUT}; }
  25% { transform: translateY(0); animation-timing-function: ${SINE_IN}; }
  50%, 100% { transform: translateY(${DROP}px); }
}
@keyframes tm-glow-alpenglow {
  0%, 3% { opacity: 0; }
  9% { opacity: 1; }
  17%, 33% { opacity: 0; }
  41% { opacity: 1; }
  48%, 100% { opacity: 0; }
}
@keyframes tm-glow-star {
  0%, 54% { opacity: 0; }
  62%, 88% { opacity: 0.7; }
  96%, 100% { opacity: 0; }
}
`,
  (s) => `
${s}.tm-glow * { animation: none !important; }
${s}.tm-glow .moon-x, ${s}.tm-glow .star, ${s}.tm-glow .alpenglow { opacity: 0; }
`,
);

export function Alpenglow({ className }: ThinkingMarkProps) {
  const clip = useId();
  return (
    <>
      <MarkStyle id="alpenglow" css={CSS} />
      <svg
        viewBox="0 0 24 20"
        width="24"
        height="20"
        className={cn("tm-glow h-5 w-auto shrink-0", className)}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <defs>
          <clipPath id={clip}>
            <path d={skyPath} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clip})`}>
          <circle className="star" cx="3.4" cy="4.4" r="0.35" strokeWidth="0.8" />
          <circle className="star" cx="19.6" cy="3.2" r="0.35" strokeWidth="0.8" />
          <circle className="star" cx="21.4" cy="8" r="0.35" strokeWidth="0.8" />
          <g className="sun-x">
            <g className="sun-y stroke-link-foreground">
              <circle cx={TOP.x} cy={TOP.y} r="1.9" strokeWidth="1.25" />
              <path d={rays(8, 2.9, 3.6)} strokeWidth="0.8" />
            </g>
          </g>
          <g className="moon-x">
            <g className="moon-y">
              <path d={MOON} strokeWidth="1.25" />
            </g>
          </g>
        </g>
        <path d="M0 18 H24" strokeWidth="1" opacity="0.35" />
        <path d={ridgePath} strokeWidth="1.5" />
        <path d={SNOW} strokeWidth="0.9" opacity="0.7" />
        <path className="alpenglow stroke-link-foreground" d={SNOW} strokeWidth="1.25" />
      </svg>
    </>
  );
}
