import { z } from "zod";

import { getInvite } from "@/lib/invites";
import { inviteDetail } from "@/lib/lead-view";
import { authorize, json } from "@/lib/machine-api";

/* One invite: its link and status, the job, company and contact, the
   research package, each visitor's inbox, and engagement (sign-ins, link
   opens, pages, messages, inbox events). Never the password. Bearer
   REPORT_API_TOKEN. */

export const dynamic = "force-dynamic";

export async function GET(request: Request, ctx: RouteContext<"/api/agent/invites/[id]">) {
  const denied = await authorize(request, "GET /api/agent/invites/:id");
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return json({ error: "Not found" }, 404);
  const invite = await getInvite(id);
  if (!invite) return json({ error: "Not found" }, 404);
  return json(await inviteDetail(invite));
}
