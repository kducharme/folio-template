import type { Metadata } from "next";

import { BlockView } from "@/components/blocks/block-view";
import type { Block } from "@/components/blocks/schema";
import { ContentSections } from "@/components/ds/content-sections";
import { PageHeader } from "@/components/ds/page-header";
import { getAbout, getCompanies, getKnowledgeDoc, isTodo } from "@/lib/content";
import { workHref } from "@/lib/paths";

export const metadata: Metadata = { title: "Background" };

/* Built from the knowledge base (content/knowledge/background.md) and the
   company files, the same sources the agent answers from. The work history
   is drawn as a timeline rather than repeated as a list. */
export default function BackgroundPage() {
  const about = getAbout();
  const doc = getKnowledgeDoc("background");
  const timeline: Block = {
    kind: "timeline",
    title: "Where I've worked",
    items: getCompanies().map((c) => ({
      when: isTodo(c.dates) ? "" : c.dates,
      title: `${c.name} · ${c.role}`,
      detail: c.summary,
      href: c.projects.length ? workHref(c.slug) : undefined,
    })),
  };
  const sections = (doc?.sections ?? []).filter((s) => s.id !== "where-i-ve-worked");

  return (
    <main className="quiet-scroll min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-10 px-6 py-12">
        <PageHeader
          eyebrow={[about.title, about.location && !isTodo(about.location) ? about.location : null].filter(Boolean).join(" · ")}
          title={about.name}
          description={doc?.summary}
        />
        <BlockView block={timeline} />
        <ContentSections sections={sections} />
      </div>
    </main>
  );
}
