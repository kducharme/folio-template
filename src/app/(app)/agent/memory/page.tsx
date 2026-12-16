import type { Metadata } from "next";
import { desc, eq, sql } from "drizzle-orm";

import { BlockView } from "@/components/blocks/block-view";
import { KIT_BODY, KIT_TITLE } from "@/components/ds/kit/kit-row";
import { PageHeader } from "@/components/ds/page-header";
import { activeLearnings } from "@/lib/agent/learnings";
import { getVisitor } from "@/lib/auth/session";
import { getDb, schema } from "@/lib/db";

import { YourMemory } from "./your-memory";

export const metadata: Metadata = { title: "Agent: Memory" };

const LAYERS = [
  {
    title: "This conversation",
    body: "Every turn, the agent gets your thread so far, which page you're on, the pages you've read and for how long, and the questions you've asked before.",
  },
  {
    title: "What it chooses to remember",
    body: "When you tell it who you are or what you're hiring for, show interest in something, or ask something it can't answer, it can save a one-line memory with its remember tool. You'll see a small “saved to memory” note when it does, and it carries into your later visits.",
  },
  {
    title: "What everyone asks",
    body: "After each answer, the question is categorized in the background: what it was about, which projects it touched, and whether the agent had an answer. the designer reads these to decide what to write next and how the agent should answer.",
  },
  {
    title: "What it learns over time",
    body: "Once a day, the agent reads the week's questions together and proposes changes: something the designer should write down, or a way it should answer differently. Nothing changes until the designer approves it; approved changes are listed below. No one visitor's words reach another visitor.",
  },
];

export const dynamic = "force-dynamic";

const shortDate = (d: Date) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });

export default async function AgentMemoryPage() {
  /* Aggregates only: nobody's individual memories or questions appear here. */
  const db = await getDb();
  const visitor = await getVisitor();
  const [[memories], [questions], topics, mine, learnings] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(schema.memories),
    db
      .select({
        n: sql<number>`count(*)::int`,
        answered: sql<number>`coalesce(round(100.0 * avg(case when ${schema.chatInsights.answered} then 1 else 0 end)), 0)::int`,
      })
      .from(schema.chatInsights),
    db.execute(
      sql`select t as topic, count(*)::int as n from ${schema.chatInsights}, jsonb_array_elements_text(${schema.chatInsights.topics}) as t group by t order by n desc limit 6`,
    ),
    visitor
      ? db
          .select({ id: schema.memories.id, kind: schema.memories.kind, note: schema.memories.note, createdAt: schema.memories.createdAt })
          .from(schema.memories)
          .where(eq(schema.memories.visitorId, visitor.id))
          .orderBy(desc(schema.memories.createdAt))
      : Promise.resolve([]),
    activeLearnings(),
  ]);
  const topTopics = (topics as unknown as { rows?: { topic: string }[] }).rows ?? (topics as unknown as { topic: string }[]);

  return (
    <main className="quiet-scroll min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-10 px-6 py-12">
        <PageHeader
          eyebrow="Agent"
          title="Memory"
          description="Four layers, from this conversation to what the agent learns over time. Numbers here are live and aggregate; individual conversations stay private."
        />
        <BlockView
          block={{
            kind: "metric",
            items: [
              { label: "Questions categorized", value: String(questions?.n ?? 0) },
              { label: "Answered from my notes", value: `${questions?.answered ?? 0}%` },
              { label: "Memories saved", value: String(memories?.n ?? 0) },
            ],
          }}
        />
        {Array.isArray(topTopics) && topTopics.length ? (
          <p className="kit-p text-muted-foreground">
            What people ask about most: {topTopics.map((t) => t.topic).join(", ")}.
          </p>
        ) : null}
        <section className="flex flex-col gap-3">
          <h2 className="kit-h2">What I remember about you</h2>
          <YourMemory
            offRecord={visitor?.offRecord ?? false}
            memories={mine.map((m) => ({ id: m.id, kind: m.kind, note: m.note, when: shortDate(m.createdAt) }))}
          />
        </section>
        <ol className="flex flex-col gap-6">
          {LAYERS.map((l, i) => (
            <li key={l.title} className="grid grid-cols-[28px_1fr] gap-3">
              <span className="kit-small text-muted-foreground bg-muted flex size-7 items-center justify-center rounded-full tabular-nums">
                {i + 1}
              </span>
              <div className="flex flex-col gap-1">
                <h2 className={KIT_TITLE}>{l.title}</h2>
                <p className={KIT_BODY}>{l.body}</p>
              </div>
            </li>
          ))}
        </ol>
        <section className="flex flex-col gap-3">
          <h2 className="kit-h2">What I&apos;ve learned</h2>
          {learnings.length ? (
            <BlockView
              block={{
                kind: "timeline",
                items: learnings
                  .slice()
                  .reverse()
                  .slice(0, 20)
                  .map((l) => ({ when: shortDate(l.createdAt), title: l.title, detail: l.instruction })),
              }}
            />
          ) : (
            <p className="kit-p text-muted-foreground">
              Nothing approved yet. The first changes land here once the designer reviews them.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
