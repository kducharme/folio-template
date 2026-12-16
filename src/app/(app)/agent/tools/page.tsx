import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";

import { KIT_BODY, KIT_TITLE } from "@/components/ds/kit/kit-row";
import { PageHeader } from "@/components/ds/page-header";
import { buildTools } from "@/lib/agent/tools";
import { BLOCK_LABELS, blocksDrawnBy } from "@/lib/block-kit";

export const metadata: Metadata = { title: "Agent: Tools" };

/** A tool's inputs, read from its schema, so the page is the code. */
function inputsOf(schema: unknown): string[] {
  try {
    const json = z.toJSONSchema(schema as z.ZodType) as { properties?: Record<string, unknown> };
    return Object.keys(json.properties ?? {});
  } catch {
    return [];
  }
}

export default function AgentToolsPage() {
  /* With the role-fit tool, which only appears for a visitor the designer invited
     about a role. */
  const tools = Object.entries(buildTools({ visitorId: "", fit: true }));
  return (
    <main className="quiet-scroll min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-10 px-6 py-12">
        <PageHeader
          eyebrow="Agent"
          title="Tools"
          description="The agent chooses what to show by calling tools; each tool builds blocks from the content files, and every block is validated before it renders. This page is generated from the same definitions the agent uses, and the block kit shows each block live."
        />
        <section className="flex flex-col gap-4">
          <h2 className="kit-h2">Tools ({tools.length})</h2>
          <ul className="bg-card divide-border/60 divide-y rounded-md border">
            {tools.map(([name, t]) => {
              const inputs = inputsOf((t as { inputSchema?: unknown }).inputSchema);
              const blocks = blocksDrawnBy(name);
              return (
                <li key={name} className="flex flex-col gap-1.5 p-d-5">
                  <code className={KIT_TITLE}>{name}</code>
                  <p className={KIT_BODY}>{(t as { description?: string }).description}</p>
                  {inputs.length ? (
                    <p className="kit-small text-label-foreground">Inputs: {inputs.join(", ")}</p>
                  ) : null}
                  {blocks.length ? (
                    <p className="kit-small text-label-foreground">
                      Draws:{" "}
                      {blocks.map((kind, i) => (
                        <span key={kind}>
                          {i ? ", " : null}
                          <Link
                            href={`/agent/blocks?block=${kind}`}
                            className="text-foreground underline-offset-4 hover:underline"
                          >
                            {BLOCK_LABELS[kind]}
                          </Link>
                        </span>
                      ))}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </main>
  );
}
