import "server-only";

import { and, desc, eq } from "drizzle-orm";

import { getDb, schema } from "@/lib/db";
import type { Invite } from "@/lib/db/schema";

import type { Finding, Research } from "./package";

/* Where an invite's research package lives: on the invite. Invites from
   before packages (when Folio researched in the background) keep their
   approved research, read as a package so the agent and the inbox treat
   both the same; the first write replaces it. */

export async function researchFor(invite: Pick<Invite, "id" | "research">): Promise<Research | null> {
  if (invite.research) return invite.research as Research;
  return legacyResearch(invite.id).catch(() => null);
}

export async function setResearch(inviteId: string, research: Research | null) {
  const db = await getDb();
  await db
    .update(schema.invites)
    .set({ research, researchAt: research ? new Date() : null })
    .where(eq(schema.invites.id, inviteId));
}

/* ── Research from the old background pipeline ───────────────────────────── */

type LegacyDoc = {
  summary?: string;
  role?: { title?: string; priorities?: { text: string }[]; mustHaves?: { text: string }[] };
  company?: { oneLiner?: string; recentMoves?: { text: string }[] };
  people?: { name: string; role: string; values?: string[]; notableIdeas?: string[]; sources?: string[] }[];
  designPhilosophy?: { principles?: { text: string; sources?: string[] }[] };
  voice?: { tone?: string; avoid?: string[] };
  relevanceMap?: { projectSlug: string; angle: string }[];
};
type LegacyFinding = { area: string; claim: string; sourceUrl: string; confidence: "high" | "medium" | "low" };
const CONFIDENCE = { high: 0.9, medium: 0.6, low: 0.3 } as const;

async function legacyResearch(inviteId: string): Promise<Research | null> {
  const db = await getDb();
  const [row] = await db
    .select()
    .from(schema.visitorContexts)
    .where(and(eq(schema.visitorContexts.inviteId, inviteId), eq(schema.visitorContexts.status, "approved")))
    .orderBy(desc(schema.visitorContexts.version))
    .limit(1);
  const doc = row?.doc as LegacyDoc | null;
  if (!row || !doc || (row.quality as { thin?: boolean } | null)?.thin) return null;
  const join = (xs: { text: string }[] | undefined) => (xs ?? []).map((x) => x.text).join(" ");
  /* The people and design findings are the audience; role and company are
     summarized above them. */
  const audience: Finding[] = ((row.research as LegacyFinding[] | null) ?? [])
    .filter((f) => f.area === "people" || f.area === "design" || f.area === "voice")
    .slice(0, 20)
    .map((f, i) => ({ id: `legacy${i}`, finding: f.claim, sourceUrl: f.sourceUrl, confidence: CONFIDENCE[f.confidence] ?? 0.5 }));
  return {
    roleSummary: [doc.role?.title, join(doc.role?.priorities), join(doc.role?.mustHaves)].filter(Boolean).join(". ") || undefined,
    company: [doc.company?.oneLiner, join(doc.company?.recentMoves)].filter(Boolean).join(" ") || undefined,
    audience,
    emphasis: (doc.relevanceMap ?? []).map((r) => `${r.projectSlug}: ${r.angle}`).slice(0, 6),
    avoid: doc.voice?.avoid?.slice(0, 6),
    tone: doc.voice?.tone,
    updatedAt: (row.approvedAt ?? row.createdAt).toISOString(),
    by: "legacy",
  };
}
