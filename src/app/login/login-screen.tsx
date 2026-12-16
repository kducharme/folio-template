import { companyOf, getAbout, getKnowledge, getProject, getProjects, isTodo } from "@/lib/content";
import type { Teaser } from "@/lib/agent/invite-teaser";
import { ownerMarkSrc } from "@/lib/magic-link";

import { AgentPreview, type PreviewData, type ProjectInfo } from "./agent-preview";
import { LoginForm, type LoginDefaults } from "./login-form";

/* Side by side: the form on the left, a conversation with the agent playing
   on the right so visitors see what's behind it. Phones get the form alone.
   /login shows the generic version; a personal link (/i/<slug>) greets the
   person and plays the teaser written for them. */

function projectInfo(slug: string): ProjectInfo | null {
  const project = getProject(slug);
  const company = project ? companyOf(project) : undefined;
  return project && company
    ? {
        title: project.title,
        company: company.name,
        role: project.role,
        summary: project.summary,
        logo: project.logo,
        badges: project.badges,
        hasImpact: project.impact.some((m) => !isTodo(m.value)),
      }
    : null;
}

/** The preview's real content: headline metrics, a project, and
 *  for a personal link its teaser with the projects it shows. */
function previewData(teaser: Teaser | null): PreviewData {
  const tldr = getKnowledge().find((k) => k.slug === "tldr");
  const projects: Record<string, ProjectInfo> = {};
  for (const r of teaser?.rounds ?? []) {
    const info = r.project ? projectInfo(r.project) : null;
    if (r.project && info) projects[r.project] = info;
  }
  const featuredSlug = getProjects()[0]?.slug ?? "";
  return {
    /* The first three highlights, as in the app; a placeholder shows as "—". */
    metrics: tldr?.metrics?.slice(0, 3) ?? [],
    project: featuredSlug ? projectInfo(featuredSlug) : null,
    teaser,
    projects,
  };
}

const INTRO =
  "I built my portfolio as an app, with a working agent version of me inside it. Ask it anything, and it'll walk you through my work the way I would.";

/** Company logo on its own, or the owner's mark beside it when they set one.
 *  The template's cube is not a logo, so it is not shown. */
function SignInLogos({ companyLogoUrl }: { companyLogoUrl?: string }) {
  const company = ownerMarkSrc(companyLogoUrl);
  const owner = ownerMarkSrc(getAbout().logo);
  if (!company) return null;
  return (
    <div className="mb-2 flex items-center gap-3">
      {owner ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={owner} alt="" className="h-8 w-auto object-contain" />
          <span className="text-muted-foreground">×</span>
        </>
      ) : null}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={company} alt="Company logo" className="h-8 w-auto object-contain" />
    </div>
  );
}

export function LoginScreen({
  heading,
  intro = INTRO,
  next,
  code,
  source,
  slug,
  defaults,
  teaser = null,
  companyLogoUrl,
  openDemo = false,
  notice,
}: {
  heading: string;
  intro?: string;
  next?: string;
  code?: string;
  source?: string;
  /** The personal link this sign-in came from (/i/<slug>). */
  slug?: string;
  defaults?: LoginDefaults;
  teaser?: Teaser | null;
  companyLogoUrl?: string;
  openDemo?: boolean;
  /** A reason sign-in was reached from somewhere else, such as a full demo. */
  notice?: string;
}) {
  return (
    /* Exactly one screen tall on desktop: nothing scrolls but the form column,
       and only when the window is too short for it. */
    <main className="bg-background grid min-h-dvh md:h-dvh md:grid-cols-2 md:overflow-hidden">
      <div className="flex items-center justify-center px-4 py-12 sm:px-8 md:min-h-0 md:overflow-y-auto md:px-12">
        <div className="w-full max-w-[400px]">
          <div className="mb-6 flex flex-col gap-2">
            <SignInLogos companyLogoUrl={companyLogoUrl} />
            <h1 className="kit-h1">{heading}</h1>
            <p className="kit-p text-muted-foreground text-pretty">{intro}</p>
            {notice ? <p className="kit-small text-foreground bg-muted rounded-md px-3 py-2">{notice}</p> : null}
          </div>
          <LoginForm next={next} code={code} source={source} slug={slug} defaults={defaults} openDemo={openDemo} />
        </div>
      </div>
      {/* Inset 12px from the top, right and bottom, like the app's chat panel. */}
      <aside aria-label="A preview of the portfolio agent" className="hidden min-h-0 p-3 pl-0 md:flex">
        <div className="bg-sidebar flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-md py-12">
          <AgentPreview data={previewData(teaser)} photo={ownerMarkSrc(getAbout().photo)} />
        </div>
      </aside>
    </main>
  );
}
