import type { Metadata } from "next";

import { KIT_TITLE } from "@/components/ds/kit/kit-row";
import { Markdown } from "@/components/ds/markdown";
import { PageHeader } from "@/components/ds/page-header";
import { getSkills } from "@/lib/skills";

export const metadata: Metadata = { title: "Agent: Skills" };

export default function AgentSkillsPage() {
  const skills = getSkills();
  return (
    <main className="quiet-scroll min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-10 px-6 py-12">
        <PageHeader
          eyebrow="Agent"
          title="Skills"
          description="Procedures for situations that need more than an answer. The agent always sees each skill's name and when to use it, and loads the steps only when the situation comes up; some tools refuse to run until their skill is loaded. Each one is a Markdown file in content/skills."
        />
        <ul className="flex flex-col gap-4">
          {skills.map((s) => (
            <li key={s.name} className="bg-card flex flex-col gap-3 rounded-md border p-d-5">
              <div className="flex flex-col gap-1">
                <h2 className={KIT_TITLE}>{s.name.replace(/-/g, " ")}</h2>
                <p className="kit-p text-muted-foreground">{s.description}</p>
              </div>
              <Markdown>{s.steps}</Markdown>
              {s.tools.length ? (
                <p className="kit-small text-muted-foreground">Uses: {s.tools.join(", ")}</p>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
