import type { Metadata } from "next";
import { TextLink } from "@/components/ds/buttons";
import { notFound } from "next/navigation";
import matter from "gray-matter";
import { ArrowLeft } from "@phosphor-icons/react/ssr";

import { ContentSections } from "@/components/ds/content-sections";
import { PageHeader } from "@/components/ds/page-header";
import { getAbout, getCompany, getKnowledgeDoc, getProject, type ProjectSection } from "@/lib/content";

/* ── One knowledge file, in the open ──────────────────────────────────────────
   Exactly what the agent reads for a topic: rendered, with each section's
   source id (what its citations point at), and the Markdown itself. Lines
   the designer hasn't written yet show as placeholders, never their contents.
   ─────────────────────────────────────────────────────────────────────────── */

type Doc = { title: string; summary?: string; prefix: string; sections: ProjectSection[]; raw: string; file: string };

function load(kind: string, slug: string): Doc | null {
  if (kind === "knowledge" && slug === "about") {
    const a = getAbout();
    return { title: "About", summary: undefined, prefix: "knowledge/about", sections: a.sections, raw: a.raw, file: "content/about.md" };
  }
  if (kind === "knowledge") {
    const d = getKnowledgeDoc(slug);
    return d && { title: d.title, summary: d.summary, prefix: `knowledge/${slug}`, sections: d.sections, raw: d.raw, file: `content/knowledge/${slug}.md` };
  }
  if (kind === "projects") {
    const p = getProject(slug);
    return p && { title: `${p.company}: ${p.nav ?? p.title}`, summary: p.summary, prefix: `projects/${slug}`, sections: p.sections, raw: p.raw, file: `content/projects/${slug}.md` };
  }
  if (kind === "companies") {
    const c = getCompany(slug);
    return c && { title: c.name, summary: c.summary, prefix: `companies/${slug}`, sections: [], raw: c.raw, file: `content/companies/${slug}.md` };
  }
  return null;
}

const sectionSlug = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/** The file as written, with unwritten placeholders reduced to a marker. */
function publicMarkdown(raw: string) {
  return raw
    .split("\n")
    .map((line) => (/^TODO\b/.test(line.trim()) ? "[Not written yet]" : line))
    .join("\n");
}

export async function generateMetadata({ params }: PageProps<"/agent/knowledge/[kind]/[slug]">): Promise<Metadata> {
  const { kind, slug } = await params;
  return { title: `Knowledge: ${load(kind, slug)?.title ?? "Not found"}` };
}

export default async function KnowledgeDocPage({ params }: PageProps<"/agent/knowledge/[kind]/[slug]">) {
  const { kind, slug } = await params;
  const doc = load(kind, slug);
  if (!doc) notFound();
  const facts = Object.entries(matter(doc.raw).data).filter(([, v]) => typeof v === "string" || typeof v === "number" || typeof v === "boolean");

  return (
    <main className="quiet-scroll min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-10 px-6 py-12">
        <TextLink href="/agent/knowledge" className="kit-small flex w-fit items-center gap-1.5">
          <ArrowLeft className="size-3.5" aria-hidden /> All knowledge
        </TextLink>
        <PageHeader eyebrow={doc.file} title={doc.title} description={doc.summary && !/^TODO\b/.test(doc.summary) ? doc.summary : undefined} />

        {facts.length ? (
          <dl className="bg-card grid grid-cols-[minmax(96px,auto)_1fr] gap-x-4 gap-y-2 rounded-md border p-4 text-[13px] leading-5">
            {facts.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="min-w-0 break-words">{/^TODO\b/.test(String(v)) ? "Not written yet" : String(v)}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        {doc.sections.map((s) => (
          <div key={s.id} className="flex flex-col gap-2">
            <ContentSections sections={[s]} />
            <code className="kit-small text-muted-foreground">source: {doc.prefix}#{sectionSlug(s.title)}</code>
          </div>
        ))}

        <details className="bg-card group rounded-md border">
          <summary className="kit-small text-foreground cursor-pointer px-4 py-3 font-semibold select-none">
            View the Markdown
          </summary>
          <pre className="quiet-scroll overflow-x-auto border-t p-4 text-[12px] leading-5 whitespace-pre-wrap">
            {publicMarkdown(doc.raw)}
          </pre>
        </details>
      </div>
    </main>
  );
}
