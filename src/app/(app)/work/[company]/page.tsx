import { notFound, redirect } from "next/navigation";

import { getCompany } from "@/lib/content";
import { workHref } from "@/lib/paths";

/** A company opens on its first project tab. */
export default async function CompanyPage({ params }: PageProps<"/work/[company]">) {
  const { company: slug } = await params;
  const company = getCompany(slug);
  if (!company?.projects.length) notFound();
  redirect(workHref(company.slug, company.projects[0].slug));
}
