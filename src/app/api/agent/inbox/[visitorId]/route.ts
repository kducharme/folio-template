import { z } from "zod";

import { visitorInbox } from "@/lib/inbox-admin";
import { authorize, json } from "@/lib/machine-api";

/* One visitor's inbox: who they are (and whether it's the demo account),
   every item with its status, source, reason and timestamps, progress,
   inbox zero, and the recent inbox events. Bearer REPORT_API_TOKEN. */

export const dynamic = "force-dynamic";

export async function GET(request: Request, ctx: RouteContext<"/api/agent/inbox/[visitorId]">) {
  const denied = await authorize(request, "GET /api/agent/inbox/:visitorId");
  if (denied) return denied;
  const { visitorId } = await ctx.params;
  if (!z.uuid().safeParse(visitorId).success) return json({ error: "Not found" }, 404);
  const inbox = await visitorInbox(visitorId);
  if (!inbox) return json({ error: "Not found" }, 404);
  return json(inbox);
}
