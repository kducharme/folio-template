import type { Metadata } from "next";

import { BlockView } from "@/components/blocks/block-view";
import { ContentSections } from "@/components/ds/content-sections";
import { PageHeader } from "@/components/ds/page-header";
import { getKnowledgeDoc } from "@/lib/content";

export const metadata: Metadata = { title: "FAQ" };

/* The TL;DR and the questions hiring managers ask first, from the knowledge
   base. */
export default function FaqPage() {
  const tldr = getKnowledgeDoc("tldr");
  const faq = getKnowledgeDoc("faq");
  return (
    <main className="quiet-scroll min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-10 px-6 py-12">
        <PageHeader eyebrow="Background" title="The short version" description={tldr?.headline} />
        {tldr?.metrics?.length ? <BlockView block={{ kind: "metric", items: tldr.metrics.slice(0, 4) }} /> : null}
        {tldr ? <ContentSections sections={tldr.sections.filter((s) => s.id !== "highlights")} /> : null}
        {faq ? (
          <div className="flex flex-col gap-8">
            <h2 className="kit-h1">Questions people ask</h2>
            <ContentSections sections={faq.sections} />
          </div>
        ) : null}
      </div>
    </main>
  );
}
