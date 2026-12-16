import { z } from "zod";

import { revokeInvite } from "@/lib/invites";
import { authorize, json } from "@/lib/machine-api";

/* Revokes an invite and ends its sessions: the next request from any of them
   is signed out. Bearer REPORT_API_TOKEN (lib/machine-api). */

export const dynamic = "force-dynamic";

export async function POST(request: Request, ctx: RouteContext<"/api/agent/invites/[id]/revoke">) {
  const denied = await authorize(request, "POST /api/agent/invites/:id/revoke");
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return json({ error: "Not found" }, 404);
  const result = await revokeInvite(id);
  if (!result) return json({ error: "Not found" }, 404);
  return json(result);
}
