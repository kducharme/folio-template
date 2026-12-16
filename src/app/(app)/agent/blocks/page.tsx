import type { Metadata } from "next";
import { Suspense } from "react";

import { BlockKit } from "@/components/agent/block-kit";
import { blockKit } from "@/lib/block-kit";

export const metadata: Metadata = { title: "Agent: Block kit" };

/** Every block the agent can draw, with live examples (lib/block-kit). */
export default async function AgentBlocksPage() {
  const entries = await blockKit();
  return (
    <main className="quiet-scroll min-h-0 flex-1 overflow-y-auto">
      <Suspense>
        <BlockKit entries={entries} />
      </Suspense>
    </main>
  );
}
