import type { Metadata } from "next";
import { withArrows } from "@/components/ds/arrow-text";
import { headers } from "next/headers";
import { ArrowLeft } from "@phosphor-icons/react/ssr";
import { desc, eq, sql } from "drizzle-orm";

import { TextLink } from "@/components/ds/buttons";
import { Pill } from "@/components/ds/pill";
import { getDb, schema } from "@/lib/db";
import { getDemoInvite } from "@/lib/demo-ids";
import { listInboxes, type InboxRow } from "@/lib/inbox-admin";

import { AccessRequests } from "./access-requests";
import { CodeForm } from "./code-form";
import { CreateDemo, DemoControls } from "./demo-controls";
import { Leads } from "./leads";
import { BlockButton, LearningToggle, ReviewButtons, RevokeButton, RunLearnings } from "./row-actions";

export const metadata: Metadata = { title: "Admin" };

const TH = "kit-small text-muted-foreground h-8 px-2 text-left font-medium whitespace-nowrap";
const TD = "px-2 py-2 align-top text-[13px] leading-5";

const when = (d: Date | null) =>
  d ? d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—";

/** One signed-in visitor: who they are and when they last opened the chat. */
function VisitorRow({ row }: { row: InboxRow }) {
  return (
    <div className="flex items-center gap-4 px-2 py-3">
      <span className="min-w-0 flex-1 text-[13px] leading-5">
        <span className="font-semibold">{row.name}</span>
        {row.company ? <span className="text-muted-foreground"> · {row.company}</span> : null}
      </span>
      <span className="text-muted-foreground text-[13px] leading-5">{when(row.lastSeen)}</span>
    </div>
  );
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="kit-h2">{title}</h2>
        {action}
      </div>
      <div className="bg-card min-w-0 overflow-x-auto rounded-md border p-4">{children}</div>
    </section>
  );
}

export default async function AdminPage() {
  const db = await getDb();
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;

  /* The demo account (lib/demo) is the designer testing, not a visitor: it's left
     out of every list and stat below and shown in its own section. */
  const notDemo = sql`${schema.visitors.inviteId} is null or ${schema.visitors.inviteId} not in (select id from ${schema.invites} where demo)`;
  const [codes, visitors, insights, proposals, learnings, runs, inboxes, demo] = await Promise.all([
    db
      .select({
        id: schema.accessCodes.id,
        code: schema.accessCodes.code,
        label: schema.accessCodes.label,
        note: schema.accessCodes.note,
        revokedAt: schema.accessCodes.revokedAt,
        lastUsedAt: schema.accessCodes.lastUsedAt,
        visitors: sql<number>`count(distinct ${schema.sessions.visitorId})::int`,
        signIns: sql<number>`count(${schema.sessions.id})::int`,
        who: sql<string[]>`coalesce(array_agg(distinct (select v.name || coalesce(' (' || v.company || ')', '') from ${schema.visitors} v where v.id = ${schema.sessions.visitorId})) filter (where ${schema.sessions.visitorId} is not null), '{}')`,
      })
      .from(schema.accessCodes)
      .leftJoin(schema.sessions, eq(schema.sessions.accessCodeId, schema.accessCodes.id))
      .groupBy(schema.accessCodes.id)
      .orderBy(desc(schema.accessCodes.createdAt)),
    db
      .select({
        id: schema.visitors.id,
        name: schema.visitors.name,
        company: schema.visitors.company,
        email: schema.visitors.email,
        lastSeen: schema.visitors.lastSeen,
        blockedAt: schema.visitors.blockedAt,
        code: schema.accessCodes.label,
        messages: sql<number>`(select count(*)::int from ${schema.events} e where e.visitor_id = ${schema.visitors.id} and e.type = 'chat_message')`,
        limited: sql<number>`(select count(*)::int from ${schema.events} e where e.visitor_id = ${schema.visitors.id} and e.type = 'rate_limited')`,
        views: sql<number>`(select count(*)::int from ${schema.pageViews} v where v.visitor_id = ${schema.visitors.id})`,
      })
      .from(schema.visitors)
      .leftJoin(schema.accessCodes, eq(schema.accessCodes.id, schema.visitors.accessCodeId))
      /* Only people who've signed in: an invite writes its visitor ahead. */
      .where(sql`(${notDemo}) and exists (select 1 from ${schema.sessions} s where s.visitor_id = ${schema.visitors.id})`)
      .orderBy(desc(schema.visitors.lastSeen))
      .limit(100),
    db
      .select({
        question: schema.chatInsights.question,
        intent: schema.chatInsights.intent,
        topics: schema.chatInsights.topics,
        answered: schema.chatInsights.answered,
        gap: schema.chatInsights.gap,
        name: schema.visitors.name,
        createdAt: schema.chatInsights.createdAt,
      })
      .from(schema.chatInsights)
      .innerJoin(schema.visitors, eq(schema.visitors.id, schema.chatInsights.visitorId))
      .where(notDemo)
      .orderBy(desc(schema.chatInsights.createdAt))
      .limit(50),
    db.select().from(schema.learningProposals).orderBy(desc(schema.learningProposals.createdAt)).limit(30),
    db.select().from(schema.agentLearnings).orderBy(desc(schema.agentLearnings.createdAt)),
    db
      .select({
        n: sql<number>`count(*)::int`,
        p50: sql<number>`coalesce(percentile_cont(0.5) within group (order by ${schema.agentRuns.latencyMs}), 0)::int`,
        input: sql<number>`coalesce(sum(${schema.agentRuns.inputTokens}), 0)::bigint`,
        output: sql<number>`coalesce(sum(${schema.agentRuns.outputTokens}), 0)::bigint`,
        cached: sql<number>`coalesce(sum(${schema.agentRuns.cacheReadTokens}), 0)::bigint`,
      })
      .from(schema.agentRuns)
      .where(
        sql`${schema.agentRuns.createdAt} > now() - interval '7 days' and (${schema.agentRuns.visitorId} is null or ${schema.agentRuns.visitorId} not in (select v.id from ${schema.visitors} v join ${schema.invites} i on i.id = v.invite_id where i.demo))`,
      ),
    listInboxes(),
    getDemoInvite(),
  ]);
  const demoInbox = demo ? inboxes.find((r) => r.inviteId === demo.id) : undefined;
  const visitorInboxes = inboxes.filter((r) => !r.demo);
  const week = runs[0];
  const cacheShare = Number(week?.input) ? Math.round((100 * Number(week.cached)) / Number(week.input)) : 0;

  return (
    <main className="min-h-dvh min-w-0">
      <div className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-12 px-4 py-8 md:px-6 md:py-12">
        <header className="flex flex-col gap-2">
          <TextLink href="/" className="kit-small flex w-fit items-center gap-1.5">
            <ArrowLeft className="size-3.5" aria-hidden /> Back to the portfolio
          </TextLink>
          <h1 className="kit-display">Admin</h1>
          <p className="kit-p text-muted-foreground">
            Invites are personal links for one recruiter or company. Each one is also a job you can follow.
            Your bio and case studies live in the <code>content</code> folder, not on this page.
          </p>
          <p className="kit-small">
            <TextLink href="/admin/invites/new" className="kit-small">Create an invite</TextLink>
          </p>
        </header>

        <AccessRequests origin={origin} />

        <Section title="Access codes">
          <CodeForm origin={origin} />
          <table className="mt-6 w-full border-collapse">
            <thead>
              <tr className="border-b">
                {["For", "Code", "Used by", "Sign-ins", "Last used", ""].map((c) => (
                  <th key={c} className={TH}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-border/60 divide-y">
              {codes.map((c) => (
                <tr key={c.id} className={c.revokedAt ? "opacity-50" : undefined}>
                  <td className={TD}>
                    <span className="font-semibold">{c.label}</span>
                    {c.note ? <span className="text-muted-foreground block">{c.note}</span> : null}
                  </td>
                  <td className={TD}><code>{c.code}</code></td>
                  <td className={TD}>
                    {c.who.length ? c.who.join(", ") : <span className="text-muted-foreground">Not used yet</span>}
                  </td>
                  <td className={TD}>{c.signIns}</td>
                  <td className={TD}>{c.revokedAt ? "Revoked" : when(c.lastUsedAt)}</td>
                  <td className={`${TD} text-right`}>{c.revokedAt ? null : <RevokeButton id={c.id} />}</td>
                </tr>
              ))}
              {codes.length === 0 ? (
                <tr><td className={`${TD} text-muted-foreground`} colSpan={6}>No codes yet.</td></tr>
              ) : null}
            </tbody>
          </table>
        </Section>

        <Section title="Visitors">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b">
                {["Visitor", "Via", "Pages", "Messages", "Limited", "Last seen", ""].map((c) => (
                  <th key={c} className={TH}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-border/60 divide-y">
              {visitors.map((v) => (
                <tr key={v.id} className={v.blockedAt ? "opacity-50" : undefined}>
                  <td className={TD}>
                    <span className="font-semibold">{v.name}</span>
                    <span className="text-muted-foreground block">{[v.company, v.email].filter(Boolean).join(" · ")}</span>
                  </td>
                  <td className={TD}>{v.code ?? "Shared password"}</td>
                  <td className={TD}>{v.views}</td>
                  <td className={TD}>{v.messages}</td>
                  <td className={TD}>{v.limited ? <Pill variant="status-dot" tone="warning" size="sm">{v.limited}</Pill> : "—"}</td>
                  <td className={TD}>{when(v.lastSeen)}</td>
                  <td className={`${TD} text-right`}><BlockButton id={v.id} blocked={!!v.blockedAt} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        <Section title="Leads">
          <Leads origin={origin} />
        </Section>

        <Section title="Conversations">
          <p className="kit-p text-muted-foreground mb-2">
            Each signed-in visitor. They get one continuous chat, not a list of topics.
          </p>
          {visitorInboxes.length ? (
            <ul className="divide-border/60 divide-y">
              {visitorInboxes.map((r) => (
                <li key={r.visitorId}>
                  <VisitorRow row={r} />
                </li>
              ))}
            </ul>
          ) : (
            <p className={`${TD} text-muted-foreground`}>No visitors yet. Someone appears here the first time they reach Home.</p>
          )}
        </Section>

        <Section
          title="Demo account"
          action={
            <Pill variant="status-dot" tone="warning" size="sm">
              Left out of reports
            </Pill>
          }
        >
          {demo ? (
            <div className="flex flex-col gap-6">
              <div className="grid gap-4 sm:grid-cols-3">
                {[
                  ["Sign in as", demo.name],
                  ["Password", "DEMO_INVITE_PASSWORD"],
                  ["Scenario", [demo.company, demo.role].filter(Boolean).join(" · ") || "None"],
                ].map(([label, value]) => (
                  <div key={label} className="flex min-w-0 flex-col gap-0.5">
                    <span className="kit-small text-muted-foreground">{label}</span>
                    {label === "Password" ? (
                      <code className="text-[13px] leading-5">{value}</code>
                    ) : (
                      <span className="truncate text-[13px] leading-5 font-semibold">{value}</span>
                    )}
                  </div>
                ))}
              </div>
              {demo.slug ? (
                <p className="kit-small text-muted-foreground">
                  Personal link, with the name filled in:{" "}
                  <TextLink href={`/i/${demo.slug}`} className="kit-small">{`${origin}/i/${demo.slug}`}</TextLink>
                </p>
              ) : null}
              <DemoControls company={demo.company ?? ""} role={demo.role ?? ""} />
              {demoInbox ? (
                <div className="border-t pt-2">
                  <VisitorRow row={demoInbox} />
                </div>
              ) : (
                <p className="kit-small text-muted-foreground">No conversation yet. It starts the first time the demo reaches Home.</p>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="kit-p text-muted-foreground">
                A persistent test account, &ldquo;Demo Reviewer&rdquo; at Linear for a Principal Product Designer role.
                It signs in with the DEMO_INVITE_PASSWORD environment variable and is created on
                its first sign-in, or now.
              </p>
              <CreateDemo />
            </div>
          )}
        </Section>

        <Section title="Agent, last 7 days">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              ["Answers", String(week?.n ?? 0)],
              ["Median time", `${((week?.p50 ?? 0) / 1000).toFixed(1)}s`],
              ["Tokens in / out", `${Math.round(Number(week?.input ?? 0) / 1000)}k / ${Math.round(Number(week?.output ?? 0) / 1000)}k`],
              ["From cache", `${cacheShare}%`],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-col">
                <span className="kit-small text-muted-foreground">{label}</span>
                <span className="font-display text-[22px] leading-7 tabular-nums">{value}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Learnings" action={<RunLearnings />}>
          <p className="kit-p text-muted-foreground">
            Proposed daily from what people asked. Approving a behavior makes it a standing
            instruction and lists it publicly on {withArrows("Agent → Memory")}; approving content just marks it
            as something to write.
          </p>
          <table className="mt-4 w-full border-collapse">
            <thead>
              <tr className="border-b">
                {["Proposal", "Kind", "Evidence", "Status", ""].map((c) => (
                  <th key={c} className={TH}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-border/60 divide-y">
              {proposals.map((p) => (
                <tr key={p.id} className={p.status === "rejected" ? "opacity-50" : undefined}>
                  <td className={TD}>
                    <span className="font-semibold">{p.title}</span>
                    <span className="text-muted-foreground block">{p.body}</span>
                  </td>
                  <td className={TD}>{p.kind}</td>
                  <td className={`${TD} text-muted-foreground`}>
                    {(p.evidence as string[]).slice(0, 3).map((e, i) => <span key={i} className="block">&ldquo;{e}&rdquo;</span>)}
                  </td>
                  <td className={TD}>{p.status}</td>
                  <td className={`${TD} text-right`}>{p.status === "pending" ? <ReviewButtons id={p.id} /> : null}</td>
                </tr>
              ))}
              {proposals.length === 0 ? (
                <tr><td className={`${TD} text-muted-foreground`} colSpan={5}>No proposals yet.</td></tr>
              ) : null}
            </tbody>
          </table>
          {learnings.length ? (
            <>
              <h3 className="kit-h3 mt-8">In effect</h3>
              <ul className="divide-border/60 mt-2 divide-y">
                {learnings.map((l) => (
                  <li key={l.id} className={`flex items-start justify-between gap-4 py-2 ${l.active ? "" : "opacity-50"}`}>
                    <span className="text-[13px] leading-5">
                      <span className="font-semibold">{l.title}</span>
                      <span className="text-muted-foreground block">{l.instruction}</span>
                    </span>
                    <LearningToggle id={l.id} active={l.active} />
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </Section>

        <Section title="What people ask">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b">
                {["Question", "Intent", "Answered", "Who", "When"].map((c) => (
                  <th key={c} className={TH}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-border/60 divide-y">
              {insights.map((q, i) => (
                <tr key={i}>
                  <td className={TD}>
                    {q.question}
                    {q.gap ? <span className="text-danger-foreground block">Missing: {q.gap}</span> : null}
                    {(q.topics as string[]).length ? (
                      <span className="text-muted-foreground block">{(q.topics as string[]).join(", ")}</span>
                    ) : null}
                  </td>
                  <td className={TD}>{q.intent.replace(/_/g, " ")}</td>
                  <td className={TD}>
                    <Pill variant="status-dot" tone={q.answered ? "success" : "danger"} size="sm">
                      {q.answered ? "Yes" : "No"}
                    </Pill>
                  </td>
                  <td className={TD}>{q.name}</td>
                  <td className={TD}>{when(q.createdAt)}</td>
                </tr>
              ))}
              {insights.length === 0 ? (
                <tr><td className={`${TD} text-muted-foreground`} colSpan={5}>No questions yet.</td></tr>
              ) : null}
            </tbody>
          </table>
        </Section>
      </div>
    </main>
  );
}
