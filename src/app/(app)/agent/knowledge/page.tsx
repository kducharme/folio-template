import type { Metadata } from "next";

import { TextLink } from "@/components/ds/buttons";
import { KIT_BODY, KIT_TITLE } from "@/components/ds/kit/kit-row";
import { PageHeader } from "@/components/ds/page-header";
import { Pill } from "@/components/ds/pill";
import { getAbout, getCompanies, getKnowledge } from "@/lib/content";

export const metadata: Metadata = { title: "Agent: Knowledge" };

/** How much of a file is still a placeholder: the honest version of "coverage". */
function todos(raw: string) {
  return (raw.match(/^TODO\b/gm) ?? []).length;
}

function Row({ title, summary, href, open }: { title: string; summary?: string; href?: string; open: number }) {
  return (
    <li className="flex items-start justify-between gap-4 p-d-5">
      <div className="flex min-w-0 flex-col gap-1">
        {href ? (
          <TextLink tone="title" href={href} className={KIT_TITLE}>
            {title}
          </TextLink>
        ) : (
          <span className={KIT_TITLE}>{title}</span>
        )}
        {summary ? <p className={KIT_BODY}>{summary}</p> : null}
      </div>
      <Pill variant="status-dot" tone={open ? "neutral" : "success"} size="sm">
        {open ? `${open} to write` : "Complete"}
      </Pill>
    </li>
  );
}

export default function AgentKnowledgePage() {
  const knowledge = getKnowledge();
  const companies = getCompanies();
  return (
    <main className="quiet-scroll min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-10 px-6 py-12">
        <PageHeader
          eyebrow="Agent"
          title="Knowledge"
          description="Everything the agent knows is a Markdown file the designer wrote, loaded in full on every turn (no search, no guessing). Open any file to read exactly what the agent reads. Parts he hasn't written yet are marked, and the agent says so instead of filling the gap."
        />
        <section className="flex flex-col gap-4">
          <h2 className="kit-h2">About the designer</h2>
          <ul className="bg-card divide-border/60 divide-y rounded-md border">
            <Row title="About" summary="The basics: name, role, location, how to reach me." href="/agent/knowledge/knowledge/about" open={todos(getAbout().raw)} />
            {knowledge.map((k) => (
              <Row key={k.slug} title={k.title} summary={k.summary} href={`/agent/knowledge/knowledge/${k.slug}`} open={todos(k.raw)} />
            ))}
          </ul>
        </section>
        <section className="flex flex-col gap-4">
          <h2 className="kit-h2">Companies</h2>
          <ul className="bg-card divide-border/60 divide-y rounded-md border">
            {companies.map((c) => (
              <Row key={c.slug} title={c.name} summary={c.summary} href={`/agent/knowledge/companies/${c.slug}`} open={todos(c.raw)} />
            ))}
          </ul>
        </section>
        <section className="flex flex-col gap-4">
          <h2 className="kit-h2">Projects</h2>
          <ul className="bg-card divide-border/60 divide-y rounded-md border">
            {companies.flatMap((c) =>
              c.projects.map((p) => (
                <Row
                  key={p.slug}
                  title={`${c.name}: ${p.nav ?? p.title}`}
                  summary={/^TODO\b/.test(p.summary) ? undefined : p.summary}
                  href={`/agent/knowledge/projects/${p.slug}`}
                  open={todos(p.raw)}
                />
              )),
            )}
          </ul>
        </section>
      </div>
    </main>
  );
}
