/* ── The site map ─────────────────────────────────────────────────────────────
   Pure and client-safe: the rail, the header's title and tabs, the composer's
   "Viewing" chip and the agent's memory all name pages from here, so they
   can't disagree.
     /                         Home (the conversation)
     /work/<company>/<project> a project, one tab among its company's projects
     /about, /about/how-i-work About, with its pages as tabs
   ─────────────────────────────────────────────────────────────────────────── */

export type SiteProject = { slug: string; nav: string; title: string };
export type SiteCompany = { slug: string; name: string; icon?: string; projects: SiteProject[] };

/** The two "About" sections, each a rail row whose pages are header tabs. */
export const SECTIONS = {
  background: {
    title: "Background",
    pages: [
      { href: "/about", label: "Career" },
      { href: "/about/how-i-work", label: "How I work" },
      { href: "/about/faq", label: "FAQ" },
    ],
  },
  agent: {
    title: "Agent",
    pages: [
      { href: "/agent", label: "Overview" },
      { href: "/agent/knowledge", label: "Knowledge" },
      { href: "/agent/skills", label: "Skills" },
      { href: "/agent/tools", label: "Tools" },
      { href: "/agent/blocks", label: "Block kit" },
      { href: "/agent/memory", label: "Memory" },
      { href: "/agent/evals", label: "Evals" },
    ],
  },
} as const;

export const workHref = (company: string, project?: string) =>
  project ? `/work/${company}/${project}` : `/work/${company}`;

export type Tab = { href: string; label: string; active: boolean };
export type Location = {
  /** What the header calls the page group ("Acme", "About", "Home"). */
  title: string;
  kind: "home" | "work" | "background" | "agent" | "other";
  company?: SiteCompany;
  tabs: Tab[];
  /** The page itself, for the Viewing chip and the agent ("Acme: Scheduling pages"). */
  label: string | null;
};

export function locate(path: string, companies: SiteCompany[]): Location {
  const clean = path.split(/[?#]/)[0].replace(/\/$/, "") || "/";
  if (clean === "/") return { title: "Home", kind: "home", tabs: [], label: "Home" };

  for (const [kind, section] of Object.entries(SECTIONS) as [keyof typeof SECTIONS, (typeof SECTIONS)[keyof typeof SECTIONS]][]) {
    /* Exact, or a page nested under one (/agent/knowledge/faq → Knowledge). */
    const page =
      section.pages.find((p) => p.href === clean) ??
      section.pages.find((p) => p.href !== "/about" && p.href !== "/agent" && clean.startsWith(`${p.href}/`));
    if (page) {
      return {
        title: section.title,
        kind,
        tabs: section.pages.map((p) => ({ href: p.href, label: p.label, active: p.href === page.href })),
        label: `${section.title}: ${page.label}`,
      };
    }
  }

  const m = /^\/work\/([^/]+)(?:\/([^/]+))?/.exec(clean);
  const company = m ? companies.find((c) => c.slug === decodeURIComponent(m[1])) : undefined;
  if (company) {
    const project =
      company.projects.find((p) => p.slug === decodeURIComponent(m![2] ?? "")) ?? company.projects[0];
    return {
      title: company.name,
      kind: "work",
      company,
      tabs: company.projects.map((p) => ({
        href: workHref(company.slug, p.slug),
        label: p.nav,
        active: p.slug === project?.slug,
      })),
      label: project ? `${company.name}: ${project.nav}` : company.name,
    };
  }
  return { title: "", kind: "other", tabs: [], label: null };
}

/** Kept for callers that only need the page's name. */
export function labelForPath(path: string, companies: SiteCompany[]): string | null {
  return locate(path, companies).label;
}

/** The project slug a path belongs to, for page-view records. */
export function projectSlugOf(path: string): string | null {
  return /^\/work\/[^/]+\/([^/?#]+)/.exec(path)?.[1] ?? null;
}
