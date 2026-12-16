import { z } from "zod";

import { describePrepared, prepareWelcome, type PreparedWelcome } from "@/lib/agent/prepared-welcome";
import { getInvite } from "@/lib/invites";
import { authorize, json } from "@/lib/machine-api";

/* The invite's prepared first turn (lib/agent/prepared-welcome), for review.
   GET shows it as text plus the blocks it draws; POST writes it again from
   the research package. Bearer REPORT_API_TOKEN. */

export const dynamic = "force-dynamic";
export const maxDuration = 120;

async function load(request: Request, id: string, route: string) {
  const denied = await authorize(request, route);
  if (denied) return { denied };
  if (!z.uuid().safeParse(id).success) return { denied: json({ error: "Not found" }, 404) };
  const invite = await getInvite(id);
  if (!invite) return { denied: json({ error: "Not found" }, 404) };
  return { invite };
}

export async function GET(request: Request, ctx: RouteContext<"/api/agent/invites/[id]/welcome">) {
  const { id } = await ctx.params;
  const { invite, denied } = await load(request, id, "GET /api/agent/invites/:id/welcome");
  if (denied) return denied;
  return json({
    inviteId: id,
    preparedAt: invite.preparedAt,
    welcome: describePrepared(invite.preparedWelcome as PreparedWelcome | null),
  });
}

export async function POST(request: Request, ctx: RouteContext<"/api/agent/invites/[id]/welcome">) {
  const { id } = await ctx.params;
  const { denied } = await load(request, id, "POST /api/agent/invites/:id/welcome");
  if (denied) return denied;
  const prepared = await prepareWelcome(id);
  if (!prepared) return json({ error: "Nothing to prepare: this invite has no research package, or its inbox has no Why the designer item" }, 409);
  return json({ inviteId: id, preparedAt: new Date(), welcome: describePrepared(prepared) });
}
