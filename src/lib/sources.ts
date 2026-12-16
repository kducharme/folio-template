import "server-only";

import { cache } from "react";

import { getAbout, getCompanies, getKnowledge, getKnowledgeDoc, getProjects, type ProjectSection } from "@/lib/content";

/* ── Sources ──────────────────────────────────────────────────────────────────
   Every passage the agent can draw on has a stable id, so a block or a
   sentence can say where it came from and a visitor can open it:
     projects/<slug>#<section>   a section of a case study
     knowledge/<slug>#<section>  a section of the knowledge base
     companies/<slug>            a company summary
   The ids are written into the content the model reads (lib/agent/
   system-prompt), checked when tools build blocks, and resolved by
   /api/sources when a visitor opens one.
   ─────────────────────────────────────────────────────────────────────────── */

export type Source = { id: string; label: string; title: string; body: string };

const sectionSlug = (title: string) =>
  title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/** Markdown with each `## Heading` followed by its source id. */
export function annotate(raw: string, prefix: string) {
  return raw.replace(/^## +(.+)$/gm, (_, h: string) => `## ${h} [source: ${prefix}#${sectionSlug(h)}]`);
}

function fromSections(prefix: string, label: string, sections: ProjectSection[]): Source[] {
  return sections.map((s) => ({
    id: `${prefix}#${s.id}`,
    label: `${label} · ${s.title}`,
    title: s.title,
    body: s.body,
  }));
}

export const sourceIndex = cache((): Map<string, Source> => {
  const all: Source[] = [];
  for (const p of getProjects()) {
    all.push(...fromSections(`projects/${p.slug}`, `${p.company}: ${p.nav ?? p.title}`, p.sections));
  }
  for (const k of getKnowledge()) {
    const doc = getKnowledgeDoc(k.slug);
    if (doc) all.push(...fromSections(`knowledge/${k.slug}`, k.title, doc.sections));
  }
  for (const c of getCompanies()) {
    all.push({ id: `companies/${c.slug}`, label: c.name, title: `${c.name} · ${c.role}`, body: c.summary });
  }
  const about = getAbout();
  all.push(...fromSections("knowledge/about", "About", about.sections));
  return new Map(all.map((s) => [s.id, s]));
});

export function isSource(id: string) {
  return sourceIndex().has(id);
}

/** Keeps only ids that exist; a block never cites something that isn't there. */
export function validSources(ids: string[] | undefined) {
  return (ids ?? []).filter(isSource);
}

export const projectSource = (slug: string, section = "overview") => `projects/${slug}#${section}`;
