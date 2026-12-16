import { z } from "zod";

import { listAccessRequests, toJson } from "@/lib/access-requests";
import { authorize, json } from "@/lib/machine-api";

/* Access requests from the Request Access page, newest first, optionally by
   status (?status=pending). Bearer REPORT_API_TOKEN. */

export const dynamic = "force-dynamic";

const STATUS = z.enum(["pending", "approved", "denied"]);

export async function GET(request: Request) {
  const denied = await authorize(request, "GET /api/agent/access-requests");
  if (denied) return denied;
  const raw = new URL(request.url).searchParams.get("status");
  const status = raw ? STATUS.safeParse(raw) : null;
  if (status && !status.success) return json({ error: "status must be pending, approved or denied" }, 400);
  const rows = await listAccessRequests(status?.data ?? null);
  return json({ accessRequests: rows.map(toJson) });
}
