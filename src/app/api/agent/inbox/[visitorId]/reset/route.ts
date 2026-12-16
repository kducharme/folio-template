import { eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "@/lib/db";
import { resetVisitorInbox } from "@/lib/inbox-reset";
import { visitorInbox } from "@/lib/inbox-admin";
import { authorize, json } from "@/lib/machine-api";

/* Back to a first visit: the visitor's inbox items, threads and completion
   go (for the demo account, its memories, page views and events too), and
   the three items are written again. Bearer REPORT_API_TOKEN. */

export const dynamic = "force-dynamic";

export async function POST(request: Request, ctx: RouteContext<"/api/agent/inbox/[visitorId]/reset">) {
  const denied = await authorize(request, "POST /api/agent/inbox/:visitorId/reset");
  if (denied) return denied;
  const { visitorId } = await ctx.params;
  if (!z.uuid().safeParse(visitorId).success) return json({ error: "Not found" }, 404);
  const db = await getDb();
  const [row] = await db
    .select({ visitor: schema.visitors, demo: schema.invites.demo })
    .from(schema.visitors)
    .leftJoin(schema.invites, eq(schema.invites.id, schema.visitors.inviteId))
    .where(eq(schema.visitors.id, visitorId))
    .limit(1);
  if (!row) return json({ error: "Not found" }, 404);
  await resetVisitorInbox(visitorId, { demo: !!row.demo });
  console.log(`[inbox] reset ${visitorId}${row.demo ? " (demo)" : ""}`);
  return json({ reset: true, ...(await visitorInbox(visitorId)) });
}
