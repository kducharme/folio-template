import { ContentSections } from "@/components/ds/content-sections";
import { PageHeader } from "@/components/ds/page-header";
import { Pill } from "@/components/ds/pill";
import type { CaseStudyData } from "@/lib/case-study-data";
import { cn } from "@/lib/utils";

import { ProjectViews } from "./project-views";

/** A case study: its title, summary and tags, then the ways to see it
 *  (Walkthrough with its pictures, Impact, the visitor's own composed views,
 *  and "+" to compose another). The same view on the project's page and in
 *  the canvas beside the chat; in the canvas the panel's header already
 *  names it, so the big title steps aside and the open tab stays out of the
 *  URL. */
export function CaseStudyView({ data, inCanvas = false }: { data: CaseStudyData; inCanvas?: boolean }) {
  const tags = (
    <ul className="flex flex-wrap gap-2" aria-label="Project details">
      {data.tags.map((t) => (
        <li key={t.label}>
          <Pill variant="status-dot" tone={t.tone} size="md">
            {t.label}
          </Pill>
        </li>
      ))}
    </ul>
  );
  return (
    <div className={cn("flex flex-col", inCanvas ? "gap-8" : "gap-10")}>
      {inCanvas ? (
        <div className="flex flex-col gap-3">
          {data.summary ? <p className="kit-p text-muted-foreground text-pretty">{data.summary}</p> : null}
          {tags}
        </div>
      ) : (
        <PageHeader title={data.title} wide description={data.summary ?? undefined} footer={tags} />
      )}
      <ProjectViews
        key={data.slug}
        project={data.slug}
        walkthrough={<ContentSections sections={data.sections} visuals={data.visuals} slug={data.slug} />}
        impact={data.impact}
        views={data.views}
        syncUrl={!inCanvas}
      />
    </div>
  );
}
