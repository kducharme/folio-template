import { cn } from "@/lib/utils";

import { EASE, loop, MarkStyle, poses, sheet, type ThinkingMarkProps } from "./shared";

/* ── Trail shoes ──────────────────────────────────────────────────────────────
   Just the shoes, cartoon-style: a pair of lugged trail runners doing fast
   feet down a singletrack, the trail streaming under them and a ridgeline
   drifting by slowly behind. Each shoe strikes heel-first, rolls flat, toes
   off, kicks up behind and swings through; the far one runs half a stride
   behind, fainter. A little dust leaves every toe-off.
   ─────────────────────────────────────────────────────────────────────────── */
const STRIDE = 0.6;
/* Ground speed during stance: 8.4 units in 38% of a stride. */
const SPEED = 8.4 / (0.38 * STRIDE);
const DASH = 12.5;
const RIDGE_SECONDS = 10;
/* Where the shoes stand, in the frame. */
const AT = { x: 16, y: 17.4 };

/* A trail runner, facing right, origin at the middle of the sole. */
const SHOE =
  "M-4.4 0 L3.4 0 C4.4 0 5 -0.6 4.9 -1.3 C4.8 -2 4 -2.4 3 -2.7 L0.6 -4 Q-1.6 -3.5 -3.8 -5 C-4.6 -5 -4.9 -3.6 -4.9 -2.4 C-4.9 -1 -4.8 0 -4.4 0 Z";
const MIDSOLE = "M-4.85 -1.25 H4.5";
const LUGS = "M-3.6 0 v0.45 M-1.8 0 v0.45 M0 0 v0.45 M1.8 0 v0.45 M3.4 0 v0.45";
const LACES = "M2.2 -3.13 L2.63 -3.92 M1.4 -3.57 L1.83 -4.36";

/* Two copies of one 32-wide ridgeline, so sliding it by 32 loops cleanly. */
const RIDGE_POINTS = "0 7 3 5.2 5 6 8.6 2.8 11.6 5.4 13.6 4.6 17 7 20 4.8 22 5.6 25.6 3.4 28.6 6 32 7";
const RIDGE = `M${RIDGE_POINTS} ${RIDGE_POINTS.split(" ")
  .map((n, i) => (i % 2 ? n : String(Number(n) + 32)))
  .join(" ")}`;

const CSS = sheet(
  `
.tm-shoes * { transform-box: view-box; }
.tm-shoes .foot { ${loop("tm-shoes-step", STRIDE)} }
.tm-shoes .puff { transform-box: fill-box; transform-origin: center; opacity: 0; ${loop("tm-shoes-puff", STRIDE)} }
.tm-shoes .far .foot, .tm-shoes .far .puff { animation-delay: calc(var(--tm-t, 0s) - ${STRIDE / 2}s); }
.tm-shoes .trail { ${loop("tm-shoes-trail", DASH / SPEED)} }
.tm-shoes .ridge { ${loop("tm-shoes-ridge", RIDGE_SECONDS)} }

${poses("tm-shoes-step", [
  [0, { x: 4.6, y: -0.85, r: -10, ease: EASE.out }],
  [8, { x: 3.8 }],
  [46, { x: -4.6, ease: EASE.fall }],
  [54, { x: -6, y: -2, r: 24, ease: EASE.out }],
  [66, { x: -5.2, y: -4.6, r: 46, ease: EASE.sine }],
  [80, { x: -0.5, y: -4.4, r: 10, ease: EASE.sine }],
  [92, { x: 4.4, y: -2.4, r: -14, ease: EASE.fall }],
  [100, { x: 4.6, y: -0.85, r: -10 }],
])}
@keyframes tm-shoes-puff {
  0%, 50% { opacity: 0; transform: translate(0, 0) scale(0.4); animation-timing-function: ${EASE.out}; }
  53% { opacity: 0.7; transform: translate(-0.6px, -0.2px) scale(0.6); animation-timing-function: ${EASE.out}; }
  78%, 100% { opacity: 0; transform: translate(-6px, -1.4px) scale(1.5); }
}
@keyframes tm-shoes-trail { from { stroke-dashoffset: 0; } to { stroke-dashoffset: ${DASH}; } }
@keyframes tm-shoes-ridge { from { transform: translateX(0); } to { transform: translateX(-32px); } }
`,
  (s) => `
${s}.tm-shoes * { animation: none !important; }
${s}.tm-shoes .near .foot { transform: translate(2.4px, 0); }
${s}.tm-shoes .far .foot { transform: translate(-5.6px, -1.8px) rotate(22deg); }
${s}.tm-shoes .puff { opacity: 0; }
`,
);

/* A few grains of dust, kicked back at toe-off. */
function Puff() {
  return (
    <g className="puff" strokeWidth="0.7">
      <circle cx={AT.x - 2.2} cy={AT.y - 0.5} r="0.6" />
      <circle cx={AT.x - 3.6} cy={AT.y - 1.2} r="0.45" />
      <circle cx={AT.x - 3.4} cy={AT.y + 0.1} r="0.35" />
    </g>
  );
}

function Shoe() {
  return (
    <g className="foot">
      <path d={SHOE} strokeWidth="1.25" />
      <path d={MIDSOLE} strokeWidth="0.75" />
      <path d={LUGS} strokeWidth="0.75" />
      <path d={LACES} strokeWidth="0.75" />
    </g>
  );
}

export function TrailShoes({ className }: ThinkingMarkProps) {
  return (
    <>
      <MarkStyle id="trail-shoes" css={CSS} />
      <svg
        viewBox="0 0 32 20"
        width="32"
        height="20"
        className={cn("tm-shoes h-5 w-auto shrink-0", className)}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path className="ridge" d={RIDGE} strokeWidth="1" opacity="0.25" />
        <path className="trail" d="M-2 18.2 H34" strokeWidth="1" strokeDasharray="7 2 1.5 2" opacity="0.4" />
        <g className="far" opacity="0.45">
          <Puff />
          <g transform={`translate(${AT.x} ${AT.y})`}>
            <Shoe />
          </g>
        </g>
        <g className="near">
          <Puff />
          <g transform={`translate(${AT.x} ${AT.y})`}>
            <Shoe />
          </g>
        </g>
      </svg>
    </>
  );
}
