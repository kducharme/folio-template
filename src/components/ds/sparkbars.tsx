import { cn } from "@/lib/utils";

export function Sparkbars({
  data,
  className,
}: {
  data: number[];
  className?: string;
}) {
  const max = Math.max(...data) || 1;
  return (
    <div
      className={cn("flex h-8 w-full items-end justify-between", className)}
      aria-hidden
    >
      {data.map((v, i) => (
        <div
          key={i}
          className={cn(
            "w-1.5 rounded-full",
            i % 2 ? "bg-foreground/75" : "bg-muted-foreground/35",
          )}
          style={{ height: `${Math.max(12, (v / max) * 100)}%` }}
        />
      ))}
    </div>
  );
}
