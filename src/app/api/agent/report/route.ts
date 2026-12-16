import { buildReport } from "@/lib/activity-report";
import { authorize, json, parseDate } from "@/lib/machine-api";

/* Activity for a window (default: the last 24 hours): who came, what they
   read and for how long, what they asked and what the agent showed them.
   Bearer REPORT_API_TOKEN (lib/machine-api). */

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const DAY = 24 * 60 * 60 * 1000;
const MAX_WINDOW = 31 * DAY;

export async function GET(request: Request) {
  const denied = await authorize(request, "GET /api/agent/report");
  if (denied) return denied;

  const params = new URL(request.url).searchParams;
  const until = parseDate(params.get("until"));
  const since = parseDate(params.get("since"));
  if (until === null || since === null) return json({ error: "since and until must be ISO dates" }, 400);
  const end = until ?? new Date();
  const start = since ?? new Date(end.getTime() - DAY);
  if (start >= end) return json({ error: "since must be before until" }, 400);
  if (end.getTime() - start.getTime() > MAX_WINDOW) return json({ error: "The window can be at most 31 days" }, 400);

  return json(await buildReport(start, end));
}
