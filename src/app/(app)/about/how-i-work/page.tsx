import type { Metadata } from "next";

import { ContentSections } from "@/components/ds/content-sections";
import { PageHeader } from "@/components/ds/page-header";
import { getKnowledgeDoc } from "@/lib/content";

export const metadata: Metadata = { title: "How I work" };

/* How the designer thinks and works, from the knowledge base: the same files the
   agent answers from, so the page and the conversation can't disagree. */
const TOPICS = ["design-philosophy", "how-i-work", "ai-and-agents"];

export default function HowIWorkPage() {
  const docs = TOPICS.flatMap((slug) => getKnowledgeDoc(slug) ?? []);
  return (
    <main className="quiet-scroll min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-10 px-6 py-12">
        <PageHeader
          eyebrow="Background"
          title="How I work"
          description="How I think about design, how I work with teams, and where I've landed on AI."
        />
        {docs.map((d) => (
          <div key={d.slug} className="flex flex-col gap-8">
            <h2 className="kit-h1">{d.title}</h2>
            <ContentSections sections={d.sections} />
          </div>
        ))}
      </div>
    </main>
  );
}
