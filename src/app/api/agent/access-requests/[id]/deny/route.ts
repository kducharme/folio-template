import { z } from "zod";

import { denyAccessRequest, toJson } from "@/lib/access-requests";
import { authorize, json } from "@/lib/machine-api";

/* Denies a pending access request. Nothing is sent to them. Bearer
   REPORT_API_TOKEN. */

export const dynamic = "force-dynamic";

export async function POST(request: Request, ctx: RouteContext<"/api/agent/access-requests/[id]/deny">) {
  const denied = await authorize(request, "POST /api/agent/access-requests/:id/deny");
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return json({ error: "Not found" }, 404);
  const r = await denyAccessRequest(id);
  if (!r.ok) return json({ error: r.error }, r.status);
  return json({ accessRequest: toJson(r.request) });
}
