import { cn } from "@/lib/utils";

/* ── Placeholders while a tool runs ───────────────────────────────────────────
   Shaped like the block that's coming, so the thread doesn't jump when it
   lands: the real block replaces it at about the same size and settles in. */

const BAR = "bg-muted rounded-md motion-safe:animate-pulse";

export type SkeletonShape = "card" | "metric" | "timeline" | "chips" | "panel" | "line";

export const SKELETON_FOR: Record<string, SkeletonShape> = {
  show_project_card: "card",
  show_contact: "card",
  show_highlights: "metric",
  show_impact: "metric",
  show_timeline: "timeline",
  suggest_questions: "chips",
  show_case_study_section: "card",
  compare_projects: "card",
  show_points: "card",
  show_quote: "card",
  show_before_after: "card",
  show_visuals: "card",
  show_role_fit: "card",
  open_case_study: "panel",
  fit_brief: "panel",
  compose_view: "panel",
};

export function BlockSkeleton({ shape, label }: { shape: SkeletonShape; label: string }) {
  const caption = <span className="kit-small text-shimmer">{label}…</span>;
  if (shape === "line") return <p className="body-sm text-shimmer">{label}…</p>;
  if (shape === "chips") {
    return (
      <div aria-busy className="flex flex-wrap gap-2">
        {[148, 184, 132].map((w) => (
          <span key={w} className={cn(BAR, "h-8")} style={{ width: w }} />
        ))}
      </div>
    );
  }
  if (shape === "panel") {
    return (
      <div aria-busy className="bg-card flex items-center gap-3 rounded-md border px-4 py-3">
        <span className={cn(BAR, "size-8 shrink-0")} />
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          {caption}
          <span className={cn(BAR, "h-3 w-1/3")} />
        </span>
      </div>
    );
  }
  if (shape === "metric") {
    return (
      <div aria-busy className="bg-card flex flex-col gap-3 rounded-md border p-d-5">
        {caption}
        <div className="grid grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <span key={i} className="flex flex-col gap-2">
              <span className={cn(BAR, "h-6 w-2/3")} />
              <span className={cn(BAR, "h-3 w-full")} />
            </span>
          ))}
        </div>
      </div>
    );
  }
  if (shape === "timeline") {
    return (
      <div aria-busy className="bg-card flex flex-col gap-4 rounded-md border p-d-5">
        {caption}
        {[0, 1, 2].map((i) => (
          <span key={i} className="flex gap-3">
            <span className={cn(BAR, "h-3 w-16 shrink-0")} />
            <span className={cn(BAR, "h-3 flex-1")} />
          </span>
        ))}
      </div>
    );
  }
  return (
    <div aria-busy className="bg-card flex flex-col gap-3 rounded-md border p-d-4">
      <div className="flex items-center gap-3">
        <span className={cn(BAR, "size-8 shrink-0")} />
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          {caption}
          <span className={cn(BAR, "h-3 w-1/3")} />
        </span>
      </div>
      <span className={cn(BAR, "h-3 w-full")} />
      <span className={cn(BAR, "h-3 w-4/5")} />
      <span className={cn(BAR, "mt-1 h-8 w-28")} />
    </div>
  );
}
