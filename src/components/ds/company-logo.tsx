import { cn } from "@/lib/utils";

/** A company's logomark on a white tile with a gray hairline, the mark in
 *  its own colors with room around it, so marks of any shape read as one set. */
export function CompanyLogo({
  src,
  company,
  size = 32,
  mark,
  className,
}: {
  src: string;
  company: string;
  size?: 20 | 24 | 32 | 36 | 40;
  /** The logomark's own size inside the tile; defaults to 60% of the tile. */
  mark?: number;
  className?: string;
}) {
  /* Padding that leaves exactly `mark` px for the logomark inside the 1px border. */
  const padding = mark ? (size - 2 - mark) / 2 : Math.round(size * 0.2);
  return (
    <span
      className={cn(
        "border-border flex shrink-0 items-center justify-center overflow-hidden border bg-white",
        size <= 24 ? "rounded-[4px]" : "rounded-md",
        className,
      )}
      style={{ width: size, height: size, padding }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- small local asset */}
      <img src={src} alt={`${company} logo`} className="size-full object-contain" />
    </span>
  );
}
