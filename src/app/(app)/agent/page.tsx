import type { Metadata } from "next";

import { BlockView } from "@/components/blocks/block-view";
import { ContentSections } from "@/components/ds/content-sections";
import { PageHeader } from "@/components/ds/page-header";
import { getKnowledgeDoc } from "@/lib/content";

export const metadata: Metadata = { title: "Agent" };

/** The loop every message goes through, as the code runs it. */
const TURN = `flowchart LR
  V[Visitor message] --> G[Sign-in check<br/>and rate limits]
  G --> C[Context: content files<br/>+ visitor memory]
  C --> M[Claude]
  M -->|calls| T[Tools]
  T --> B[Blocks, validated<br/>against the kit]
  M --> S[Streamed reply]
  B --> S
  S --> D[(Saved + categorized)]
  D -.->|next turn| C`;

export default function AgentOverviewPage() {
  const doc = getKnowledgeDoc("this-agent");
  const sections = doc?.sections ?? [];
  const turnIndex = sections.findIndex((s) => s.id === "how-a-turn-works");
  return (
    <main className="quiet-scroll min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-10 px-6 py-12">
        <PageHeader eyebrow="Agent" title="How this agent works" description={doc?.summary} />
        <ContentSections sections={turnIndex >= 0 ? sections.slice(0, turnIndex + 1) : sections} />
        <BlockView block={{ kind: "diagram", title: "One turn", code: TURN }} />
        {turnIndex >= 0 ? <ContentSections sections={sections.slice(turnIndex + 1)} /> : null}
      </div>
    </main>
  );
}
