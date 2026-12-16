import { notFound, redirect } from "next/navigation";

import { companyOf, getProject } from "@/lib/content";
import { workHref } from "@/lib/paths";

/* Projects moved under their company (/work/<company>/<project>); old links,
   including ones already in visitors' chat history, land in the right place. */
export default async function LegacyProjectPage({ params }: PageProps<"/projects/[slug]">) {
  const { slug } = await params;
  const project = getProject(slug);
  const company = project ? companyOf(project) : null;
  if (!project || !company) notFound();
  redirect(workHref(company.slug, project.slug));
}
