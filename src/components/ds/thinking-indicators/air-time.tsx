import { cn } from "@/lib/utils";

import { EASE, loop, MarkStyle, poses, sheet, type Pose, type ThinkingMarkProps } from "./shared";

/* ── Air time ─────────────────────────────────────────────────────────────────
   A mountain biker in the attack position (standing, pedals level, elbows
   out, hydration pack on) rolling into a dirt-jump double. The bike tips up
   the kicker, the rider pumps and pops off the lip, floats the gap, matches
   the landing's backside and touches down, soaking up the hit and kicking a
   little dust, then rolls out to the next one. The trail slides by; the
   wheels turn at its pace.
   ─────────────────────────────────────────────────────────────────────────── */
const LAP = 2;
/* One jump per 56 units of trail. */
const PERIOD = 56;
const BIKE = { x: 20, y: 14.6 };
const REAR = { x: 15, y: 14.6 };
const FRONT = { x: 25, y: 14.6 };
const RADIUS = 3;
const FLAT = 19;
const LIP = { from: 36, at: 41, height: 2.4 };
const LANDER = { face: 44.4, top: 45, end: 55 };

/* Ground height under trail position x. The kicker curves up to the lip
   (y = flat - h·t²), drops straight back to the flat, then the lander: a
   short face up and a long backside that eases out to the flat. */
function groundAt(x: number) {
  const u = ((x % PERIOD) + PERIOD) % PERIOD;
  if (u >= LIP.from && u < LIP.at) return FLAT - LIP.height * ((u - LIP.from) / (LIP.at - LIP.from)) ** 2;
  if (u >= LANDER.face && u < LANDER.top) return FLAT - (LIP.height * (u - LANDER.face)) / (LANDER.top - LANDER.face);
  if (u >= LANDER.top && u < LANDER.end) {
    const t = (u - LANDER.top) / (LANDER.end - LANDER.top);
    return FLAT - LIP.height + LIP.height * (2 * t - t * t);
  }
  return FLAT;
}
/* The same shape as a path, over three periods so it can slide one and loop.
   Each quadratic has its control point set so x runs linearly and y follows
   the curves above exactly. */
function trail() {
  let d = `M${-PERIOD} ${FLAT}`;
  for (let o = -PERIOD; o < PERIOD * 2; o += PERIOD) {
    const top = FLAT - LIP.height;
    d += ` H${o + LIP.from} Q${o + (LIP.from + LIP.at) / 2} ${FLAT} ${o + LIP.at} ${top} V${FLAT}`;
    d += ` H${o + LANDER.face} L${o + LANDER.top} ${top} Q${o + (LANDER.top + LANDER.end) / 2} ${FLAT} ${o + LANDER.end} ${FLAT}`;
    d += ` H${o + PERIOD}`;
  }
  return d;
}

/* Bike pose over the lap. On the ground it rides the average height of its
   two contact points and pitches to the slope between them. It leaves the
   ground as the front wheel reaches the lip, flies an arc to APEX, and lands
   with the rear wheel on the backside, rotating to meet it on the way. */
const TAKEOFF = (LIP.at - FRONT.x) / PERIOD;
const LANDING = (LANDER.top + 1.5 - REAR.x) / PERIOD;
const APEX = { at: 0.41, y: -2.8 };
function onGround(p: number) {
  const s = p * PERIOD;
  const rear = groundAt(REAR.x + s);
  const front = groundAt(FRONT.x + s);
  return {
    y: (rear + front) / 2 - FLAT,
    r: (Math.atan2(front - rear, FRONT.x - REAR.x) * 180) / Math.PI,
  };
}
function bikeFrames(): [number, Pose][] {
  const up = onGround(TAKEOFF);
  const down = onGround(LANDING);
  const round = (n: number) => Math.round(n * 1000) / 1000;
  const at = [...Array.from({ length: 51 }, (_, i) => i / 50), TAKEOFF, APEX.at, LANDING]
    .map(round)
    .filter((p, i, all) => all.indexOf(p) === i)
    .sort((a, b) => a - b);
  return at.map((p) => {
    let pose: { y: number; r: number };
    if (p <= TAKEOFF || p >= LANDING) pose = onGround(p);
    else {
      const rising = p <= APEX.at;
      const t = rising ? (APEX.at - p) / (APEX.at - TAKEOFF) : (p - APEX.at) / (LANDING - APEX.at);
      const u = (p - TAKEOFF) / (LANDING - TAKEOFF);
      pose = {
        y: APEX.y + ((rising ? up.y : down.y) - APEX.y) * t * t,
        r: up.r + (down.r - up.r) * u * u * (3 - 2 * u),
      };
    }
    return [round(p * 100), { y: round(pose.y), r: round(pose.r) }];
  });
}

const POP = Math.round(TAKEOFF * 1000) / 10;
const DUST_AT = Math.round(LANDING * 1000) / 10;

const CSS = sheet(
  `
.tm-air * { transform-box: view-box; }
.tm-air .track { ${loop("tm-air-track", LAP)} }
.tm-air .bike { transform-origin: ${BIKE.x}px ${BIKE.y}px; ${loop("tm-air-bike", LAP)} }
.tm-air .rider { ${loop("tm-air-rider", LAP)} }
.tm-air .wheel-r { transform-origin: ${REAR.x}px ${REAR.y}px; ${loop("tm-air-spin", LAP)} }
.tm-air .wheel-f { transform-origin: ${FRONT.x}px ${FRONT.y}px; ${loop("tm-air-spin", LAP)} }
.tm-air .dust { transform-box: fill-box; transform-origin: center; opacity: 0; ${loop("tm-air-dust", LAP)} }

@keyframes tm-air-track { from { transform: translateX(0); } to { transform: translateX(${-PERIOD}px); } }
/* The trail moves 28 units a second; a wheel that size turns about 900° a lap. */
@keyframes tm-air-spin { from { transform: rotate(0deg); } to { transform: rotate(900deg); } }
${poses("tm-air-bike", bikeFrames())}
/* The rider sinks into the kicker, extends to pop at the lip, and soaks up
   the landing. */
${poses("tm-air-rider", [
  [[0, POP - 9], { ease: EASE.sine }],
  [POP - 1.5, { y: 0.6, ease: EASE.out }],
  [POP + 3, { y: -0.5, ease: EASE.sine }],
  [[POP + 10, DUST_AT], { ease: EASE.out }],
  [DUST_AT + 2.5, { y: 0.8, ease: EASE.sine }],
  [[DUST_AT + 12, 100], {}],
])}
@keyframes tm-air-dust {
  0%, ${DUST_AT - 0.5}% { opacity: 0; transform: translate(0, 0) scale(0.4); animation-timing-function: ${EASE.out}; }
  ${DUST_AT + 1}% { opacity: 0.8; transform: translate(-0.6px, -0.2px) scale(0.6); animation-timing-function: ${EASE.out}; }
  ${DUST_AT + 20}%, 100% { opacity: 0; transform: translate(-7px, -1.6px) scale(1.5); }
}
`,
  (s) => `
${s}.tm-air * { animation: none !important; }
${s}.tm-air .dust { opacity: 0; }
`,
);

function Wheel({ at, className }: { at: { x: number; y: number }; className: string }) {
  const spokes = [0, 60, 120]
    .map((deg) => {
      const a = (deg * Math.PI) / 180;
      const dx = (RADIUS - 0.4) * Math.cos(a);
      const dy = (RADIUS - 0.4) * Math.sin(a);
      return `M${(at.x - dx).toFixed(2)} ${(at.y - dy).toFixed(2)} L${(at.x + dx).toFixed(2)} ${(at.y + dy).toFixed(2)}`;
    })
    .join(" ");
  return (
    <g className={className}>
      <circle cx={at.x} cy={at.y} r={RADIUS} strokeWidth="1.25" />
      <path d={spokes} strokeWidth="0.5" opacity="0.7" />
    </g>
  );
}

export function AirTime({ className }: ThinkingMarkProps) {
  return (
    <>
      <MarkStyle id="air-time" css={CSS} />
      <svg
        viewBox="0 0 40 20"
        width="40"
        height="20"
        className={cn("tm-air h-5 w-auto shrink-0", className)}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <g className="track">
          <path d={trail()} strokeWidth="1" opacity="0.45" />
          {/* Tufts on the flats, repeated one period on so the loop is seamless. */}
          {[6, 22, 6 + PERIOD, 22 + PERIOD].map((x) => (
            <path
              key={x}
              d={`M${x} ${FLAT} l-0.5 -1 M${x} ${FLAT} l0.1 -1.3 M${x} ${FLAT} l0.6 -0.9`}
              strokeWidth="0.6"
              opacity="0.5"
            />
          ))}
        </g>
        <g className="dust" strokeWidth="0.7">
          <circle cx="12.6" cy="16.6" r="0.6" />
          <circle cx="11.2" cy="15.9" r="0.45" />
          <circle cx="11.4" cy="17.2" r="0.35" />
        </g>
        <g className="bike">
          <Wheel at={REAR} className="wheel-r" />
          <Wheel at={FRONT} className="wheel-f" />
          {/* Frame, fork, bars, a dropped saddle, cranks level. */}
          <path
            d="M15 14.6 L19.6 15 L18.2 10.8 Z M18.2 10.8 L23.2 10.4 L23.6 11.8 L19.6 15 M23.6 11.8 L25 14.6 M23.2 10.4 L23.05 9.6 L23.7 9.3 M18.2 10.8 L18.05 10.3 M17.2 10.4 L19 10.2"
            strokeWidth="1"
          />
          <path d="M17.8 15 L21.4 15" strokeWidth="0.9" />
          <g className="rider">
            {/* Far leg, faint. */}
            <path d="M16.8 9 L18.4 11.8 L17.8 14.4 M17.1 14.95 L18.7 14.95" strokeWidth="1.1" opacity="0.45" />
            {/* Near leg and shoe on the front pedal. */}
            <path d="M16.8 9 L20.4 10.8 L21.4 14.4" strokeWidth="1.25" />
            <path d="M20.7 14.95 L22.3 14.95" strokeWidth="1.4" />
            {/* Torso as a body, not a stick, with a hydration pack on it. */}
            <path d="M16.32 8.12 L20.32 5.92 A1 1 0 0 1 21.28 7.68 L17.28 9.88 A1 1 0 0 1 16.32 8.12 Z" strokeWidth="1.1" />
            <path d="M16.48 6.55 L18.67 5.35 L19.25 6.4 L17.06 7.6 Z" strokeWidth="0.9" />
            {/* Arm, elbow out, hand on the grip. */}
            <path d="M20.8 6.8 L22 8.6 L23.7 9.3" strokeWidth="1.1" />
            {/* Head and helmet with a visor. */}
            <circle cx="22.6" cy="5.3" r="1.2" strokeWidth="1" />
            <path d="M21.05 4.79 A1.6 1.6 0 0 1 24.15 4.79 L25 5.1" strokeWidth="1.2" />
          </g>
        </g>
      </svg>
    </>
  );
}
