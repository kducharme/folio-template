import { cn } from "@/lib/utils";

import { EASE, loop, MarkStyle, poses, sheet, type ThinkingMarkProps } from "./shared";

/* ── Goat ─────────────────────────────────────────────────────────────────────
   The silly one. A mountain goat crouches, leaps the gap to the higher crag
   (front legs tucked, back legs trailing), lands with a squash, and is so
   pleased with itself it pronks: a couple of stiff-legged bounces straight
   up. Then a little hop to turn around, and back the other way.
   ─────────────────────────────────────────────────────────────────────────── */
const LAP = 3.2;
/* Feet on the left crag; the right crag is GAP across and RISE higher. */
const HOME = { x: 7, y: 14 };
const GAP = 22;
const RISE = -2;

/* Two summits with flat tops to stand on, running off the bottom edge. */
const LEFT_CRAG = "M-0.6 21 L4.6 14.7 Q5 14.2 5.6 14.2 H8.4 Q9 14.2 9.4 14.7 L15 21";
const RIGHT_CRAG = "M21.4 21 L26.6 12.7 Q27 12.2 27.6 12.2 H30.4 Q31 12.2 31.4 12.7 L37 21";

/* The goat, facing right, standing at the origin. */
const BODY =
  "M-3.4 -4.2 C-3.4 -5.2 -2.6 -5.6 -1.4 -5.6 L1.4 -5.6 C2.4 -5.6 2.8 -5 2.7 -4.2 C2.6 -3.2 2.2 -2.6 1.2 -2.6 L-2 -2.6 C-2.9 -2.6 -3.4 -3.2 -3.4 -4.2 Z";
const HEAD = "M3 -7.3 C3.4 -8 4.4 -7.9 4.9 -7.2 L5.6 -6.1 C5.8 -5.7 5.5 -5.3 5 -5.4 L3.6 -5.8 C2.9 -6 2.7 -6.7 3 -7.3 Z";
const NECK = "M2.1 -4.8 L3.1 -6.2";
const HORN = "M3.7 -7.7 C3.5 -8.7 2.7 -9.1 1.8 -8.8";
const EAR = "M3.2 -7 L2.2 -6.8";
const BEARD = "M4.5 -5.5 L4.3 -4.6";
const TAIL = "M-3.3 -5 L-3.9 -5.7";
const HIP = { front: [1.5, -2.7], back: [-2, -2.7] } as const;

const CSS = sheet(
  `
.tm-goat * { transform-box: view-box; }
.tm-goat .gx { ${loop("tm-goat-x", LAP)} }
.tm-goat .gy { ${loop("tm-goat-y", LAP)} }
.tm-goat .flip { ${loop("tm-goat-flip", LAP)} }
.tm-goat .squash { ${loop("tm-goat-squash", LAP)} }
.tm-goat .pitch { transform-origin: 0 -4.5px; ${loop("tm-goat-pitch", LAP)} }
.tm-goat .front { transform-origin: ${HIP.front[0]}px ${HIP.front[1]}px; ${loop("tm-goat-front", LAP)} }
.tm-goat .back { transform-origin: ${HIP.back[0]}px ${HIP.back[1]}px; ${loop("tm-goat-back", LAP)} }

${poses("tm-goat-x", [
  [[0, 11], { ease: "linear" }],
  [[29, 64], { x: GAP, ease: "linear" }],
  [[82, 100], {}],
])}
${poses("tm-goat-y", [
  [[0, 11], { ease: EASE.rise }],
  [20, { y: -3.8, ease: EASE.fall }],
  [[29, 36], { y: RISE, ease: EASE.rise }],
  [39.5, { y: RISE - 2, ease: EASE.fall }],
  [[43, 44], { y: RISE, ease: EASE.rise }],
  [46.5, { y: RISE - 1.4, ease: EASE.fall }],
  [[49, 53], { y: RISE, ease: EASE.rise }],
  [55.5, { y: RISE - 1, ease: EASE.fall }],
  [[58, 64], { y: RISE, ease: EASE.rise }],
  [72, { y: -4, ease: EASE.fall }],
  [[82, 87], { ease: EASE.rise }],
  [90.5, { y: -1.8, ease: EASE.fall }],
  [[94, 95.5], { ease: EASE.rise }],
  [97.8, { y: -0.8, ease: EASE.fall }],
  [100, {}],
])}
${poses("tm-goat-flip", [
  [[0, 52], { ease: EASE.sine }],
  [[58, 95.5], { sx: -1, ease: EASE.sine }],
  [100, {}],
])}
${poses("tm-goat-squash", [
  [[0, 6], { ease: EASE.out }],
  [10, { sx: 1.08, sy: 0.84, ease: EASE.out }],
  [12, { sx: 0.94, sy: 1.08 }],
  [[16, 29], { ease: EASE.out }],
  [30.5, { sx: 1.1, sy: 0.82, ease: EASE.out }],
  [33, { sx: 0.98, sy: 1.03 }],
  [[35, 43], { ease: EASE.out }],
  [43.6, { sx: 1.04, sy: 0.92 }],
  [[44.4, 49], { ease: EASE.out }],
  [50, { sx: 1.05, sy: 0.9 }],
  [[52, 58], { ease: EASE.out }],
  [59, { sx: 1.04, sy: 0.93 }],
  [[60, 60.5], { ease: EASE.out }],
  [63, { sx: 1.08, sy: 0.84, ease: EASE.out }],
  [65, { sx: 0.94, sy: 1.08 }],
  [[69, 82], { ease: EASE.out }],
  [83.5, { sx: 1.1, sy: 0.82, ease: EASE.out }],
  [86, { sx: 0.98, sy: 1.03 }],
  [[87, 94], { ease: EASE.out }],
  [95, { sx: 1.04, sy: 0.92 }],
  [[96.5, 100], {}],
])}
${poses("tm-goat-pitch", [
  [[0, 11], { ease: EASE.out }],
  [14, { r: -12, ease: EASE.sine }],
  [20, { ease: EASE.sine }],
  [27, { r: 10, ease: EASE.out }],
  [[29.5, 64], { ease: EASE.out }],
  [67, { r: -12, ease: EASE.sine }],
  [72, { ease: EASE.sine }],
  [80, { r: 10, ease: EASE.out }],
  [[82.5, 100], {}],
])}
${poses("tm-goat-front", [
  [[0, 11], { ease: EASE.out }],
  [14, { r: -40, ease: EASE.sine }],
  [24, { r: -28, ease: EASE.sine }],
  [28, { r: -10, ease: EASE.out }],
  [[30, 64], { ease: EASE.out }],
  [67, { r: -40, ease: EASE.sine }],
  [77, { r: -28, ease: EASE.sine }],
  [81, { r: -10, ease: EASE.out }],
  [[83, 100], {}],
])}
${poses("tm-goat-back", [
  [[0, 11], { ease: EASE.out }],
  [14, { r: 40, ease: EASE.sine }],
  [24, { r: 24, ease: EASE.sine }],
  [28, { r: 8, ease: EASE.out }],
  [[30, 64], { ease: EASE.out }],
  [67, { r: 40, ease: EASE.sine }],
  [77, { r: 24, ease: EASE.sine }],
  [81, { r: 8, ease: EASE.out }],
  [[83, 100], {}],
])}
`,
  (s) => `
${s}.tm-goat * { animation: none !important; }
`,
);

export function Goat({ className }: ThinkingMarkProps) {
  return (
    <>
      <MarkStyle id="goat" css={CSS} />
      <svg
        viewBox="0 0 36 20"
        width="36"
        height="20"
        className={cn("tm-goat h-5 w-auto shrink-0", className)}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <g strokeWidth="1.25" opacity="0.7">
          <path d={LEFT_CRAG} />
          <path d="M3.2 16.4 L4.6 17.2 L5.8 16.4 L7 17.4" strokeWidth="0.75" opacity="0.8" />
          <path d={RIGHT_CRAG} />
          <path d="M25.2 14.8 L26.6 15.6 L27.8 14.8 L29.2 15.8 L30.6 14.8 L32 15.6" strokeWidth="0.75" opacity="0.8" />
        </g>
        <g transform={`translate(${HOME.x} ${HOME.y})`}>
          <g className="gx">
            <g className="gy">
              <g className="flip">
                <g className="squash">
                  <g className="pitch">
                    <g className="back">
                      <path d="M-1.6 -2.7 L-2.1 -1.4 L-1.7 0" strokeWidth="1.1" opacity="0.5" />
                      <path d="M-2.4 -2.7 L-2.9 -1.4 L-2.5 0" strokeWidth="1.25" />
                    </g>
                    <g className="front">
                      <path d="M1 -2.7 L1.3 -1.3 L1.1 0" strokeWidth="1.1" opacity="0.5" />
                      <path d="M1.8 -2.7 L2.1 -1.3 L1.9 0" strokeWidth="1.25" />
                    </g>
                    <path d={BODY} strokeWidth="1.3" />
                    <path d={NECK} strokeWidth="1.25" />
                    <path d={HEAD} strokeWidth="1.2" />
                    <path d={HORN} strokeWidth="1.1" />
                    <path d={EAR} strokeWidth="0.9" />
                    <path d={BEARD} strokeWidth="0.9" />
                    <path d={TAIL} strokeWidth="1" />
                    <circle cx="4.25" cy="-6.75" r="0.25" strokeWidth="0.6" />
                  </g>
                </g>
              </g>
            </g>
          </g>
        </g>
      </svg>
    </>
  );
}
