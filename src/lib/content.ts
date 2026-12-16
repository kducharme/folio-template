import "server-only";

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { cache } from "react";
import matter from "gray-matter";
import { z } from "zod";

/* Everything the visitor and the agent can learn about the designer lives in /content.
   Markdown with frontmatter; a project's `## Heading` sections become its page
   sections. Read at request time (and memoized per request) so editing a file
   never needs a code change. */

const CONTENT_DIR = join(process.cwd(), "content");

export const SECTION_IDS = ["overview", "problem", "approach", "decisions", "outcomes"] as const;
export type SectionId = (typeof SECTION_IDS)[number];

/** A picture of the work (a screen, a workshop board, a research artifact),
 *  stored in content/media/<project>/ and served only to signed-in visitors
 *  (app/api/media). It sits under one section of the case study. */
const visualMeta = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  file: z.string().regex(/^[a-z0-9-]+\.(webp|png|jpg|svg)$/),
  caption: z.string(),
  alt: z.string().optional(),
  section: z.enum(["overview", "problem", "approach", "decisions", "outcomes"]).optional(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});
export type Visual = z.infer<typeof visualMeta>;

export { mediaSrc, writtenText } from "./content-text";

const projectMeta = z.object({
  title: z.string(),
  slug: z.string(),
  company: z.string(),
  /** A company mark in /public/logos, used where the agent talks about the
   *  project (cards, the panel). */
  logo: z.string().optional(),
  /** The project's short name in the nav, after the company ("Platform and harness"). */
  nav: z.string().optional(),
  /** Position among the company's projects (its tab order), ascending. */
  order: z.number().default(99),
  role: z.string(),
  dates: z.string(),
  summary: z.string(),
  /** A dedicated short summary (150-200 chars) for landing preview cards, written to fit ~3 lines with no ellipsis. */
  previewSummary: z.string().optional(),
  /** One or two short badges on the project's card ("Agents", "0→1"): what
   *  sets it apart from the others. The first leads. */
  badges: z.array(z.string()).max(2).default([]),
  tags: z.array(z.string()).default([]),
  /** Headline results, exactly as the designer's sources state them. */
  impact: z.array(z.object({ label: z.string(), value: z.string(), note: z.string().optional() })).default([]),
  confidential: z.boolean().default(false),
  visuals: z.array(visualMeta).default([]),
});

export type ProjectMeta = z.infer<typeof projectMeta>;
export type ProjectSection = { id: string; title: string; body: string };
export type Project = ProjectMeta & { sections: ProjectSection[]; raw: string };

const aboutMeta = z.object({
  name: z.string(),
  title: z.string(),
  location: z.string().optional(),
  contact: z.record(z.string(), z.string()).default({}),
  /** The owner's own mark, a path in /public or an http(s) URL.
   *  Unset means the sign-in page shows a company logo on its own. */
  logo: z.string().optional(),
  /** A photo of the owner, a path in /public or an http(s) URL.
   *  Unset means the chat shows no agent avatar. */
  photo: z.string().optional(),
});

export type About = z.infer<typeof aboutMeta> & { sections: ProjectSection[]; raw: string };

function splitSections(body: string): ProjectSection[] {
  const parts = body.split(/^## +/m).slice(1);
  return parts.map((chunk) => {
    const [heading, ...rest] = chunk.split("\n");
    const title = heading.trim();
    return {
      id: title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
      title,
      body: rest.join("\n").trim(),
    };
  });
}

/** True when a passage is still a placeholder the designer hasn't written yet. */
export function isTodo(text: string) {
  return /^TODO\b/m.test(text.trim());
}

export const getProjects = cache((): Project[] => {
  const dir = join(CONTENT_DIR, "projects");
  return readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .sort()
    .map((file) => {
      const raw = readFileSync(join(dir, file), "utf8");
      const { data, content } = matter(raw);
      const meta = projectMeta.parse(data);
      return { ...meta, sections: splitSections(content), raw };
    })
    .sort((a, b) => a.order - b.order);
});

export const getProject = cache((slug: string) =>
  getProjects().find((p) => p.slug === slug) ?? null,
);

export const getAbout = cache((): About => {
  const raw = readFileSync(join(CONTENT_DIR, "about.md"), "utf8");
  const { data, content } = matter(raw);
  return { ...aboutMeta.parse(data), sections: splitSections(content), raw };
});

/** The nav's view of the projects: just what a link needs. */
const companyMeta = z.object({
  name: z.string(),
  slug: z.string(),
  order: z.number().default(99),
  icon: z.string().optional(),
  logo: z.string().optional(),
  role: z.string(),
  dates: z.string(),
  summary: z.string(),
});
export type Company = z.infer<typeof companyMeta> & { raw: string; projects: Project[] };

/** Companies (content/companies), each with its projects (matched by the
 *  project's `company` name) in tab order. */
export const getCompanies = cache((): Company[] => {
  const dir = join(CONTENT_DIR, "companies");
  const projects = getProjects();
  return readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map((file) => {
      const raw = readFileSync(join(dir, file), "utf8");
      const meta = companyMeta.parse(matter(raw).data);
      return { ...meta, raw, projects: projects.filter((p) => p.company === meta.name) };
    })
    .sort((a, b) => a.order - b.order);
});

export function getCompany(slug: string) {
  return getCompanies().find((c) => c.slug === slug) ?? null;
}

/** The company a project belongs to. */
export function companyOf(project: Project) {
  return getCompanies().find((c) => c.name === project.company) ?? null;
}

/** The site map the client needs: companies and their project tabs. */
export function siteCompanies() {
  return getCompanies().map((c) => ({
    slug: c.slug,
    name: c.name,
    icon: c.icon,
    projects: c.projects.map((p) => ({ slug: p.slug, nav: p.nav ?? p.title, title: p.title })),
  }));
}

const knowledgeMeta = z.object({
  title: z.string(),
  summary: z.string().optional(),
  headline: z.string().optional(),
  metrics: z.array(z.object({ label: z.string(), value: z.string(), note: z.string().optional() })).optional(),
});
export type KnowledgeDoc = z.infer<typeof knowledgeMeta> & { slug: string; raw: string };

/** The knowledge base: one topic per file in /content/knowledge (README
 *  excluded), all of it loaded into the agent's context. */
export const getKnowledge = cache((): KnowledgeDoc[] => {
  const dir = join(CONTENT_DIR, "knowledge");
  return readdirSync(dir)
    .filter((f) => f.endsWith(".md") && f.toLowerCase() !== "readme.md")
    .sort()
    .map((file) => {
      const raw = readFileSync(join(dir, file), "utf8");
      const { data } = matter(raw);
      return { ...knowledgeMeta.parse(data), slug: file.replace(/\.md$/, ""), raw };
    });
});

/** One knowledge topic with its sections, for the About pages. */
export function getKnowledgeDoc(slug: string) {
  const doc = getKnowledge().find((k) => k.slug === slug);
  if (!doc) return null;
  return { ...doc, sections: splitSections(matter(doc.raw).content) };
}
