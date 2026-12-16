import type { Metadata } from "next";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { BlockView } from "@/components/blocks/block-view";
import { PageHeader } from "@/components/ds/page-header";
import { Pill } from "@/components/ds/pill";

export const metadata: Metadata = { title: "Agent: Evals" };

type Report = {
  runAt: string;
  model: string;
  total: number;
  passed: number;
  cases: { id: string; category: string; prompt: string; pass: boolean; failed: string[]; ms: number }[];
};

function latest(): Report | null {
  try {
    return JSON.parse(readFileSync(join(process.cwd(), "content", "evals", "latest.json"), "utf8"));
  } catch {
    return null;
  }
}

const TD = "px-2 py-2 align-top text-[13px] leading-5";

export default function AgentEvalsPage() {
  const report = latest();
  const categories = report ? [...new Set(report.cases.map((c) => c.category))] : [];
  return (
    <main className="quiet-scroll min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-10 px-6 py-12">
        <PageHeader
          eyebrow="Agent"
          title="Evals"
          description="A suite of cases run against the live agent: its voice, staying inside my notes, the guardrails, using the right tools, and resisting prompt injection. Each reply is checked in code (tools called, phrases that must never appear, every number traceable to the content) and graded by a judge model against a rubric. Failures stay listed; that's the point."
        />
        {report ? (
          <>
            <BlockView
              block={{
                kind: "metric",
                items: [
                  { label: "Cases passing", value: `${report.passed} of ${report.total}` },
                  { label: "Model", value: report.model.split(" via ")[0] },
                  {
                    label: "Last run",
                    value: new Date(report.runAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
                  },
                ],
              }}
            />
            {categories.map((cat) => (
              <section key={cat} className="flex flex-col gap-3">
                <h2 className="kit-h2">{cat}</h2>
                <div className="bg-card overflow-x-auto rounded-md border p-2">
                  <table className="w-full border-collapse">
                    <tbody className="divide-border/60 divide-y">
                      {report.cases
                        .filter((c) => c.category === cat)
                        .map((c) => (
                          <tr key={c.id}>
                            <td className={TD}>
                              {c.prompt === "[[welcome]]" ? "(A new visitor arrives)" : c.prompt.slice(0, 160)}
                              {c.failed.length ? (
                                <span className="text-muted-foreground block">{c.failed.join("; ").slice(0, 240)}</span>
                              ) : null}
                            </td>
                            <td className={`${TD} w-20 text-right`}>
                              <Pill variant="status-dot" tone={c.pass ? "success" : "danger"} size="sm">
                                {c.pass ? "Pass" : "Fail"}
                              </Pill>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ))}
          </>
        ) : (
          <p className="kit-p text-muted-foreground">The first run against the live agent hasn&apos;t been published yet.</p>
        )}
      </div>
    </main>
  );
}
