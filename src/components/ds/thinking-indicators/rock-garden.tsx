import { cn } from "@/lib/utils";

import { EASE, loop, MarkStyle, sheet, type ThinkingMarkProps } from "./shared";

/* ── Rock garden ──────────────────────────────────────────────────────────────
   A mountain-bike wheel rolling down the trail. Every lap a rock comes
   at it; the wheel loads up, pops over it, lands with a squash and a small
   rebound, and kicks up a puff of dust. One clock (LAP) drives it all: the
   rock crosses in the first 40%, the rest is clean trail.
   ─────────────────────────────────────────────────────────────────────────── */
const LAP = 1.6;
const HUB = { x: 10, y: 12 };
/* The trail moves about 56 units a second; the dashes keep that pace. */
const DASH = 9.6;
const TRAIL_SECONDS = 0.17;

/* Tangential lacing, like a real wheel: each spoke leaves the hub at a slant,
   alternating direction, so they cross. */
function spokes(n: number, hub: number, rim: number) {
  const at = (r: number, a: number) =>
    `${(HUB.x + r * Math.cos(a)).toFixed(2)} ${(HUB.y + r * Math.sin(a)).toFixed(2)}`;
  return Array.from({ length: n }, (_, i) => {
    const a = (Math.PI * 2 * i) / n;
    const lean = i % 2 ? 0.9 : -0.9;
    return `M${at(hub, a)} L${at(rim, a + lean)}`;
  }).join(" ");
}

const CSS = sheet(
  `
.tm-rock * { transform-box: view-box; }
.tm-rock .hop { ${loop("tm-rock-hop", LAP)} }
.tm-rock .squash { transform-origin: ${HUB.x}px 19px; ${loop("tm-rock-squash", LAP)} }
.tm-rock .spin { transform-origin: ${HUB.x}px ${HUB.y}px; ${loop("tm-rock-spin", LAP)} }
.tm-rock .rock { ${loop("tm-rock-rock", LAP)} }
.tm-rock .trail { ${loop("tm-rock-trail", TRAIL_SECONDS)} }
.tm-rock .dust { transform-box: fill-box; transform-origin: center; opacity: 0; ${loop("tm-rock-dust", LAP)} }
.tm-rock .dust + .dust { animation-delay: calc(var(--tm-t, 0s) - 0.03s); }

@keyframes tm-rock-hop {
  0%, 8% { transform: translateY(0); animation-timing-function: ${EASE.rise}; }
  18.5% { transform: translateY(-4px); animation-timing-function: ${EASE.fall}; }
  28% { transform: translateY(0); }
  33% { transform: translateY(0); animation-timing-function: ${EASE.rise}; }
  37.5% { transform: translateY(-0.9px); animation-timing-function: ${EASE.fall}; }
  42%, 100% { transform: translateY(0); }
}
@keyframes tm-rock-squash {
  0%, 3% { transform: scale(1, 1); animation-timing-function: ${EASE.out}; }
  6.5% { transform: scale(1.05, 0.9); animation-timing-function: ${EASE.out}; }
  9.5% { transform: scale(0.97, 1.05); }
  14%, 28% { transform: scale(1, 1); animation-timing-function: ${EASE.out}; }
  29.5% { transform: scale(1.09, 0.85); animation-timing-function: ${EASE.out}; }
  33% { transform: scale(0.98, 1.03); }
  36% { transform: scale(1, 1); }
  42% { transform: scale(1, 1); animation-timing-function: ${EASE.out}; }
  43.5% { transform: scale(1.03, 0.95); }
  47%, 100% { transform: scale(1, 1); }
}
@keyframes tm-rock-spin { from { transform: rotate(0deg); } to { transform: rotate(720deg); } }
@keyframes tm-rock-rock {
  0% { transform: translateX(27px); }
  40%, 100% { transform: translateX(-9px); }
}
@keyframes tm-rock-trail { from { stroke-dashoffset: 0; } to { stroke-dashoffset: ${DASH}; } }
@keyframes tm-rock-dust {
  0%, 28% { opacity: 0; transform: translate(0, 0) scale(0.3); animation-timing-function: ${EASE.out}; }
  29% { opacity: 0.8; transform: translate(-0.5px, 0) scale(0.5); animation-timing-function: ${EASE.out}; }
  46%, 100% { opacity: 0; transform: translate(-8px, -1.5px) scale(1.4); }
}
`,
  (s) => `
${s}.tm-rock * { animation: none !important; }
${s}.tm-rock .rock { transform: translateX(18.4px); }
${s}.tm-rock .dust { opacity: 0; }
`,
);

export function RockGarden({ className }: ThinkingMarkProps) {
  return (
    <>
      <MarkStyle id="rock-garden" css={CSS} />
      <svg
        viewBox="0 0 20 20"
        width="20"
        height="20"
        className={cn("tm-rock h-5 w-auto shrink-0", className)}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path
          className="trail"
          d="M-12 19 H32"
          strokeWidth="1"
          strokeDasharray="5 1.6 1.4 1.6"
          opacity="0.35"
        />
        <g className="rock" strokeWidth="1.25" opacity="0.75">
          <path d="M-3.6 18.9 L-3 17.3 L-1.5 16.1 L0.5 15.7 L2.2 16.5 L3.3 18.1 L3.4 18.9 Z" />
          <path d="M-1.5 16.1 L-0.4 17.3 L1.5 17.6" strokeWidth="0.75" />
        </g>
        <circle className="dust" cx="6.4" cy="17.6" r="0.9" strokeWidth="0.75" />
        <circle className="dust" cx="4.2" cy="18.1" r="0.6" strokeWidth="0.75" />
        <g className="hop">
          <g className="squash">
            <g className="spin">
              <circle cx={HUB.x} cy={HUB.y} r="6.1" strokeWidth="1.6" />
              <circle cx={HUB.x} cy={HUB.y} r="4.6" strokeWidth="0.6" opacity="0.8" />
              <path d={spokes(12, 0.9, 4.6)} strokeWidth="0.45" opacity="0.75" />
              <circle cx={HUB.x} cy={HUB.y} r="0.9" strokeWidth="1" />
              {/* The valve stem: the one mark that shows the wheel turning. */}
              <path d={`M${HUB.x} ${HUB.y - 4.6} V${HUB.y - 3.4}`} strokeWidth="1.1" />
            </g>
          </g>
        </g>
      </svg>
    </>
  );
}
