import { cn } from "@/lib/utils";

import { EASE, loop, MarkStyle, poses, sheet, type Pose, type ThinkingMarkProps } from "./shared";

/* ── Cairn ────────────────────────────────────────────────────────────────────
   The stack of stones that marks a trail above the treeline, built while the
   answer is: four stones drop in one at a time, each landing with a squash
   that the stones under it feel too. The last pebble teeters, finds its
   balance, the cairn holds for a beat, then fades and the next one starts.
   ─────────────────────────────────────────────────────────────────────────── */
const LAP = 3.6;
/* Stones fall in from above the frame; the clip hides them until they enter. */
const DROP = -20;

type Stone = { d: string; /* bottom-centre, the squash pivot */ base: [number, number]; lands: number; fades: number };

const STONES: Stone[] = [
  {
    d: "M3.6 17 C3.3 15.6 4.6 14.5 6.8 14.1 C8.6 13.8 10.4 14 11.6 13.8 C13.6 13.5 16.2 14.2 16.6 15.8 C16.9 17.2 15.6 18.2 13.4 18.2 L6 18.2 C4.6 18.2 3.8 17.8 3.6 17 Z",
    base: [10, 18.2],
    lands: 6,
    fades: 88,
  },
  {
    d: "M5.9 12.9 C5.6 11.6 7 10.9 9 10.6 C11.2 10.2 13.6 10.2 14.6 11.2 C15.4 12 15 13.3 13.6 13.7 C11.8 14.2 8.6 14.1 7.2 13.9 C6.5 13.8 6 13.4 5.9 12.9 Z",
    base: [10.3, 14],
    lands: 18,
    fades: 86,
  },
  {
    d: "M6.7 9.4 C6.5 8.4 7.4 7.7 8.9 7.6 C10.6 7.5 12.4 7.9 12.8 8.9 C13.1 9.8 12.2 10.5 10.6 10.6 C9 10.7 7 10.4 6.7 9.4 Z",
    base: [9.8, 10.6],
    lands: 30,
    fades: 84,
  },
  {
    d: "M8.3 6.7 C8.2 5.7 9 5 10.1 5 C11.3 5 12 5.8 11.9 6.7 C11.8 7.4 11.1 7.8 10.1 7.8 C9.1 7.8 8.4 7.4 8.3 6.7 Z",
    base: [10.1, 7.8],
    lands: 42,
    fades: 82,
  },
];

const FALL = 6;

function stoneKeyframes(i: number) {
  const s = STONES[i];
  const L = s.lands;
  const f: [number | number[], Pose][] = [];
  const held: Pose = { o: 1 };
  /* Waiting above the frame, then the fall: accelerating, like a dropped stone. */
  f.push([0, { y: DROP, o: 1 }]);
  if (L - FALL > 0) f.push([L - FALL, { y: DROP, o: 1, ease: EASE.fall }]);
  else f[0][1].ease = EASE.fall;
  f.push([L, { ...held, ease: EASE.out }]);
  f.push([L + 1.5, { ...held, sx: 1.08, sy: 0.8, ease: EASE.out }]);
  f.push([L + 3.5, { ...held, sx: 0.97, sy: 1.05 }]);
  f.push([L + 5, held]);
  /* The stones below take a little of each later landing. */
  STONES.slice(i + 1).forEach((above, k) => {
    const give = 0.05 / (k + 1);
    f.push([above.lands, { ...held, ease: EASE.out }]);
    f.push([above.lands + 1, { ...held, sx: 1 + give / 2, sy: 1 - give, ease: EASE.out }]);
    f.push([above.lands + 3, held]);
  });
  if (i === STONES.length - 1) {
    /* The top pebble teeters before it settles. */
    f.push([L + 7, { ...held, r: 14, ease: EASE.sine }]);
    f.push([L + 10, { ...held, r: -10, ease: EASE.sine }]);
    f.push([L + 13, { ...held, r: 6, ease: EASE.sine }]);
    f.push([L + 16, { ...held, r: -3, ease: EASE.sine }]);
    f.push([L + 19, held]);
  }
  f.push([s.fades, { ...held, ease: EASE.sine }]);
  f.push([s.fades + 8, { y: 0.8, o: 0 }]);
  f.push([s.fades + 8.5, { y: DROP, o: 0 }]);
  f.push([s.fades + 9, { y: DROP, o: 1 }]);
  f.push([100, { y: DROP, o: 1 }]);
  return poses(`tm-cairn-${i}`, f.sort((a, b) => (a[0] as number) - (b[0] as number)));
}

const CSS = sheet(
  `
.tm-cairn * { transform-box: view-box; }
${STONES.map(
  (s, i) =>
    `.tm-cairn .s${i} { transform-origin: ${s.base[0]}px ${s.base[1]}px; ${loop(`tm-cairn-${i}`, LAP)} }\n${stoneKeyframes(i)}`,
).join("\n")}
`,
  (s) => `
${s}.tm-cairn * { animation: none !important; }
`,
);

export function Cairn({ className }: ThinkingMarkProps) {
  return (
    <>
      <MarkStyle id="cairn" css={CSS} />
      <svg
        viewBox="0 0 20 20"
        width="20"
        height="20"
        className={cn("tm-cairn h-5 w-auto shrink-0", className)}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M2 18.8 H18" strokeWidth="1" opacity="0.35" />
        {STONES.map((s, i) => (
          <g key={i} className={`s${i}`}>
            <path d={s.d} strokeWidth={i === 0 ? 1.4 : 1.25} />
            {/* A facet on the base stone, so it reads as rock, not a ring. */}
            {i === 0 ? <path d="M12.4 15.1 L13.9 16.1" strokeWidth="0.75" opacity="0.6" /> : null}
          </g>
        ))}
      </svg>
    </>
  );
}
