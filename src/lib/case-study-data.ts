import "server-only";

import type { Block } from "@/components/blocks/schema";
import { badgeTone } from "@/components/blocks/card-head";
import type { PillTone } from "@/components/ds/pill";
import type { ViewTab } from "@/components/work/project-views";
import { listViews } from "@/lib/case-views";
import { companyOf, isTodo, writtenText, type Project, type ProjectSection, type Visual } from "@/lib/content";
import { workHref } from "@/lib/paths";
import { projectSource } from "@/lib/sources";

/* Everything a case study shows, as plain data, so the same view renders on
   its page (a server component) and in the canvas beside the chat on Home
   (fetched from api/case-study). */

export type CaseStudyData = {
  slug: string;
  title: string;
  summary: string | null;
  logo?: string;
  href: string;
  tags: { label: string; tone: PillTone }[];
  sections: ProjectSection[];
  visuals: Visual[];
  impact: Block[];
  views: ViewTab[];
};

export async function caseStudyData(project: Project, visitorId: string | null): Promise<CaseStudyData> {
  const company = companyOf(project);
  const outcomes = project.sections.find((s) => s.id === "outcomes");
  const impact: Block[] = [
    ...(project.impact.length
      ? [{ kind: "metric" as const, sources: [projectSource(project.slug, "outcomes")], items: project.impact.slice(0, 4) }]
      : []),
    ...(outcomes && writtenText(outcomes.body)
      ? [{ kind: "section" as const, sources: [projectSource(project.slug, "outcomes")], title: outcomes.title, body: writtenText(outcomes.body) }]
      : []),
  ];
  /* The project's own badges lead, colored as on its card, then where and
     when. */
  const tags = [
    ...project.badges.map((label) => ({ label, tone: badgeTone(label) })),
    ...[company?.name ?? project.company, project.role, isTodo(project.dates) ? null : project.dates]
      .filter((t): t is string => !!t)
      .map((label) => ({ label, tone: "neutral" as const })),
  ];
  return {
    slug: project.slug,
    title: project.title,
    summary: isTodo(project.summary) ? null : project.summary,
    logo: project.logo,
    href: company ? workHref(company.slug, project.slug) : "/",
    tags,
    sections: project.sections,
    visuals: project.visuals,
    impact,
    views: visitorId ? await listViews(visitorId, project.slug) : [],
  };
}
