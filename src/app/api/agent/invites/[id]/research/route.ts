import { eq } from "drizzle-orm";
import { after } from "next/server";
import { z } from "zod";

import { writeTeaser } from "@/lib/agent/invite-teaser";
import { getDb, schema } from "@/lib/db";
import { getInvite, setInviteTeaser } from "@/lib/invites";
import { regenerateLeadInbox } from "@/lib/lead-intake";
import { authorize, invalid, json, readJson } from "@/lib/machine-api";
import { plannedItems } from "@/lib/inbox";
import { accept, generatedPlanError, researchInput } from "@/lib/research/package";
import { researchFor, setResearch } from "@/lib/research/store";

/* An invite's research package. GET returns it (each finding with its id,
   source and confidence). PATCH replaces it (mode "replace") or folds the
   new fields in (mode "merge", the default: sent fields replace, audience,
   emphasis and avoid add to what's there), and with regenerateInbox: true
   rewrites the inbox from it, touching only items not yet opened. Before
   they've signed in, the personal link's teaser is rewritten from it too.
   Bearer REPORT_API_TOKEN. */

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const body = z
  .object({
    research: researchInput,
    mode: z.enum(["replace", "merge"]).default("merge"),
    regenerateInbox: z.boolean().default(false),
  })
  .strict();

async function load(request: Request, id: string, route: string) {
  const denied = await authorize(request, route);
  if (denied) return { denied };
  if (!z.uuid().safeParse(id).success) return { denied: json({ error: "Not found" }, 404) };
  const invite = await getInvite(id);
  if (!invite) return { denied: json({ error: "Not found" }, 404) };
  return { invite };
}

export async function GET(request: Request, ctx: RouteContext<"/api/agent/invites/[id]/research">) {
  const { id } = await ctx.params;
  const { invite, denied } = await load(request, id, "GET /api/agent/invites/:id/research");
  if (denied) return denied;
  const research = await researchFor(invite);
  return json({
    inviteId: id,
    research,
    inboxPlan: plannedItems(invite, invite, research).map((p) => ({ slug: p.slug, title: p.title, preview: p.preview, source: p.source })),
    openingPreparedAt: invite.preparedAt?.toISOString() ?? null,
  });
}

export async function PATCH(request: Request, ctx: RouteContext<"/api/agent/invites/[id]/research">) {
  const { id } = await ctx.params;
  const { invite, denied } = await load(request, id, "PATCH /api/agent/invites/:id/research");
  if (denied) return denied;
  const raw = await readJson(request);
  if (raw === undefined) return json({ error: "The body must be JSON" }, 400);
  const parsed = body.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const { mode, regenerateInbox } = parsed.data;
  /* A replacement is the package the agent will follow, so it needs a plan.
     A merge that sends a plan must include a rationale on every step. */
  const planError = generatedPlanError(mode === "replace" || parsed.data.research.plan ? parsed.data.research : null);
  if (planError) return json({ error: planError }, 422);

  const taken = accept(parsed.data.research, await researchFor(invite), mode, "assistant");
  if (!taken.ok) {
    return json({ error: "The research package has personal details in text the visitor would see", rejected: taken.rejected }, 422);
  }
  await setResearch(id, taken.research);
  const inbox = regenerateInbox ? await regenerateLeadInbox(id) : null;
  /* The teaser only shows before they sign in. */
  const db = await getDb();
  const [signedIn] = await db.select({ id: schema.sessions.id }).from(schema.sessions).where(eq(schema.sessions.inviteId, id)).limit(1);
  if (!signedIn) {
    after(async () => {
      const teaser = await writeTeaser(invite, taken.research).catch(() => null);
      if (teaser) await setInviteTeaser(id, teaser);
    });
  }
  return json({
    inviteId: id,
    mode,
    research: taken.research,
    screened: taken.screened,
    inbox,
  });
}
