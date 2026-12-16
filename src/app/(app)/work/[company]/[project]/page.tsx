import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CaseStudyView } from "@/components/work/case-study-view";
import { getVisitor } from "@/lib/auth/session";
import { caseStudyData } from "@/lib/case-study-data";
import { getCompany } from "@/lib/content";

/* Per visitor: their composed views are tabs here. */
export const dynamic = "force-dynamic";

async function load(params: PageProps<"/work/[company]/[project]">["params"]) {
  const { company: c, project: p } = await params;
  const company = getCompany(c);
  const project = company?.projects.find((x) => x.slug === p);
  return company && project ? { company, project } : null;
}

export async function generateMetadata({ params }: PageProps<"/work/[company]/[project]">): Promise<Metadata> {
  const hit = await load(params);
  return { title: hit ? `${hit.company.name}: ${hit.project.nav ?? hit.project.title}` : "Work" };
}

export default async function ProjectPage({ params }: PageProps<"/work/[company]/[project]">) {
  const hit = await load(params);
  if (!hit) notFound();
  const visitor = await getVisitor();
  const data = await caseStudyData(hit.project, visitor?.id ?? null);

  return (
    <main className="quiet-scroll min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-10 px-6 pt-18 pb-12">
        <CaseStudyView data={data} />
      </div>
    </main>
  );
}
