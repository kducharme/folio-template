import { CaretRight } from "@phosphor-icons/react/ssr";
import { desc } from "drizzle-orm";

import { TextLink } from "@/components/ds/buttons";
import { Pill } from "@/components/ds/pill";
import { getDb, schema } from "@/lib/db";
import type { Invite } from "@/lib/db/schema";
import { inviteStatus } from "@/lib/invites";
import { MIN_CONFIDENCE, type Research } from "@/lib/research/package";
import { researchFor } from "@/lib/research/store";

import { FindingRow } from "./lead-controls";

/* ── Leads ────────────────────────────────────────────────────────────────────
   Every invite with the research package behind it: what it says about the
   role, the company and the people (each finding with its source and
   confidence, editable or deletable), what to emphasize and avoid, the
   and the conversation plan visitors follow.
   ─────────────────────────────────────────────────────────────────────────── */

const when = (d: Date | string | null) =>
  d ? new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—";

const BY: Record<Research["by"], string> = { assistant: "your assistant", admin: "you", legacy: "Folio's old research" };

export async function Leads({ origin }: { origin: string }) {
  const db = await getDb();
  const invites = await db.select().from(schema.invites).orderBy(desc(schema.invites.createdAt)).limit(40);
  const rows = await Promise.all(invites.map(async (invite) => ({ invite, research: await researchFor(invite).catch(() => null) })));
  if (!rows.length) return <p className="kit-p text-muted-foreground">No invites yet.</p>;
  return (
    <div className="flex flex-col">
      {rows.map(({ invite, research }) => (
        <Lead key={invite.id} invite={invite} research={research} origin={origin} />
      ))}
    </div>
  );
}

function Lead({ invite, research, origin }: { invite: Invite; research: Research | null; origin: string }) {
  const status = inviteStatus(invite);
  const steps = research?.plan ?? [];
  return (
    <details className="group border-border/60 border-b last:border-b-0">
      <summary className="hover:bg-muted/50 flex cursor-pointer list-none items-center gap-4 rounded-md px-2 py-3 [&::-webkit-details-marker]:hidden">
        <CaretRight className="text-muted-foreground size-3.5 shrink-0 transition-transform group-open:rotate-90" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-[13px] leading-5">
          <span className="font-semibold">{invite.name}</span>
          {invite.company ? <span className="text-muted-foreground"> · {invite.company}</span> : null}
          {invite.role ? <span className="text-muted-foreground"> · {invite.role}</span> : null}
        </span>
        {invite.demo ? (
          <Pill variant="status-dot" tone="warning" size="sm">
            Demo
          </Pill>
        ) : null}
        <span className="text-muted-foreground hidden w-44 text-right text-[13px] leading-5 sm:block">
          {research ? `${research.audience.length} findings · ${when(research.updatedAt)}` : "No research"}
        </span>
        <span className="w-20 text-right">
          <Pill variant="status-dot" tone={status === "active" ? "success" : "neutral"} size="sm">
            {status}
          </Pill>
        </span>
      </summary>
      <div className="flex flex-col gap-6 pb-6 pl-8">
        <p className="kit-small text-muted-foreground flex flex-wrap gap-x-2">
          {invite.slug ? (
            <span>
              <TextLink href={`/i/${invite.slug}`} className="kit-small">{`${origin}/i/${invite.slug}`}</TextLink>
              <span> · the page. The one-click link, with the key, was shown once when this invite was created.</span>
            </span>
          ) : null}
          {invite.source ? <span>· came in as {invite.source.replace(/_/g, " ")}</span> : null}
          {invite.jobPostingUrl ? (
            <span>
              ·{" "}
              <a href={invite.jobPostingUrl} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
                the posting
              </a>
            </span>
          ) : null}
        </p>
        {invite.note ? <Block label="Your angle">{invite.note}</Block> : null}
        {research ? (
          <>
            <p className="kit-small text-muted-foreground">
              Research from {BY[research.by]}, updated {when(research.updatedAt)}.
            </p>
            {research.roleSummary ? <Block label="The role">{research.roleSummary}</Block> : null}
            {research.company ? <Block label="The company">{research.company}</Block> : null}
            {research.tone ? <Block label="Their register">{research.tone}</Block> : null}
            {research.emphasis?.length ? <List label="Emphasize" items={research.emphasis} /> : null}
            {research.avoid?.length ? <List label="Steer clear of" items={research.avoid} /> : null}
            <div className="flex flex-col gap-1">
              <h4 className="kit-small text-muted-foreground font-medium">Who they are ({research.audience.length})</h4>
              {research.audience.length ? (
                <ul className="divide-border/60 divide-y">
                  {research.audience.map((f) => (
                    <FindingRow key={f.id} inviteId={invite.id} finding={f} used={f.confidence >= MIN_CONFIDENCE} />
                  ))}
                </ul>
              ) : (
                <p className="kit-small text-muted-foreground">No findings about the people.</p>
              )}
            </div>
          </>
        ) : (
          <p className="kit-small text-muted-foreground">
            No research yet. Visitors follow a fallback plan named after the case studies until your
            assistant sends a package with a plan (PATCH /api/agent/invites/{invite.id}/research).
          </p>
        )}
        {steps.length ? (
          <List label="Conversation plan" items={steps.map((step) => `${step.title}: ${step.goal}`)} />
        ) : (
          <p className="kit-small text-muted-foreground">No researched plan. The visitor sees a fallback named after the case studies.</p>
        )}
      </div>
    </details>
  );
}

function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <h4 className="kit-small text-muted-foreground font-medium">{label}</h4>
      <p className="text-[13px] leading-5 text-pretty">{children}</p>
    </div>
  );
}

function List({ label, items }: { label: string; items: string[] }) {
  return (
    <div className="flex flex-col gap-1">
      <h4 className="kit-small text-muted-foreground font-medium">{label}</h4>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-[13px] leading-5">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  );
}
