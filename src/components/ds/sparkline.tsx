"use client";

import { useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export function Sparkline({
  data,
  variant = "line",
  formatValue,
  pointLabels,
  className,
}: {
  data: number[];
  variant?: "line" | "area";

  formatValue?: (v: number) => string;

  pointLabels?: string[];
  className?: string;
}) {
  const patternId = useId();
  const wrapRef = useRef<HTMLSpanElement | null>(null);
  const [hover, setHover] = useState<number | null>(null);

  const w = 144;
  const h = 36;
  const min = Math.min(...data);
  const range = Math.max(...data) - min || 1;
  const pts = data.map((v, i) => ({
    x: (i / (data.length - 1)) * w,
    y: h - 2 - ((v - min) / range) * (h - 6),
  }));

  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2;
    const my = (pts[i].y + pts[i + 1].y) / 2;
    d += ` Q ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  const areaD = `${d} L ${w} ${h} L 0 ${h} Z`;

  const interactive = formatValue !== undefined;

  const onMove = (e: React.MouseEvent) => {
    if (!interactive) return;
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const fx = (e.clientX - rect.left) / rect.width;
    setHover(
      Math.max(0, Math.min(data.length - 1, Math.round(fx * (data.length - 1)))),
    );
  };

  const hoverPt = hover !== null ? pts[hover] : null;

  return (
    <span
      ref={wrapRef}
      className={cn("relative block", className)}
      onMouseMove={onMove}
      onMouseLeave={() => setHover(null)}
    >
      <svg
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full overflow-visible"
        aria-hidden
      >
        {variant === "area" ? (
          <>
            <defs>
              <pattern
                id={patternId}
                patternUnits="userSpaceOnUse"
                width="5"
                height="5"
                patternTransform="rotate(45)"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="5"
                  stroke="currentColor"
                  strokeWidth="1"
                  opacity="0.35"
                />
              </pattern>
            </defs>
            <path d={areaD} fill={`url(#${patternId})`} stroke="none" />
          </>
        ) : null}
        <path
          d={d}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {hoverPt !== null && hover !== null ? (
        <>
          <span
            className="bg-foreground absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white"
            style={{
              left: `${(hoverPt.x / w) * 100}%`,
              top: `${(hoverPt.y / h) * 100}%`,
            }}
            aria-hidden
          />
          <span

            className="bg-foreground text-background pointer-events-none absolute z-10 -translate-x-1/2 rounded-md px-2 py-1 text-left whitespace-nowrap"
            style={{
              left: `${Math.max(18, Math.min(82, (hoverPt.x / w) * 100))}%`,
              bottom: "calc(100% + 6px)",
            }}
          >
            <span className="block text-[11px] leading-4 font-medium">
              {formatValue!(data[hover])}
            </span>
            {pointLabels?.[hover] ? (
              <span className="text-background/70 block text-[10px] leading-3">
                {pointLabels[hover]}
              </span>
            ) : null}
          </span>
        </>
      ) : null}
    </span>
  );
}
