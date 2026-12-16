import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";
import { and, count, eq, gt } from "drizzle-orm";

import { getDb, schema } from "@/lib/db";
import { requestIpHash } from "@/lib/request-ip";

/* The private machine API (/api/agent/*): how the owner's assistant creates
   invites and pulls activity reports, with no dashboard. One bearer token,
   REPORT_API_TOKEN. The proxy lets these routes past the visitor sign-in, so
   authorize() is the only gate. JSON only, never cached, no CORS headers (a
   browser on another origin can't read a response). */

const HOUR = 60 * 60 * 1000;
/** Authorized calls per hour, across the whole API. */
const PER_HOUR = 60;
/** Failed calls per hour from one network before it's turned away early. */
const FAILED_PER_HOUR = 20;

const NO_STORE = { "cache-control": "no-store, max-age=0", "x-robots-tag": "noindex" };

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: NO_STORE });
}

/** Constant-time: both sides are hashed to the same length first, so neither
 *  the comparison nor its length check leaks anything about the token. */
function tokenMatches(header: string | null) {
  const expected = process.env.REPORT_API_TOKEN;
  if (!expected || !header?.startsWith("Bearer ")) return false;
  const a = createHash("sha256").update(header.slice(7)).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/** Null when the call may go ahead; otherwise the response to send. */
export async function authorize(request: Request, route: string): Promise<Response | null> {
  const db = await getDb();
  const ipHash = await requestIpHash();
  const ok = tokenMatches(request.headers.get("authorization"));
  const since = new Date(Date.now() - HOUR);

  const [{ n }] = ok
    ? await db
        .select({ n: count() })
        .from(schema.apiRequests)
        .where(and(eq(schema.apiRequests.ok, true), gt(schema.apiRequests.createdAt, since)))
    : await db
        .select({ n: count() })
        .from(schema.apiRequests)
        .where(
          and(
            eq(schema.apiRequests.ok, false),
            eq(schema.apiRequests.ipHash, ipHash ?? ""),
            gt(schema.apiRequests.createdAt, since),
          ),
        );
  await db.insert(schema.apiRequests).values({ route, ok, ipHash });

  if (!ok) {
    if (Number(n) >= FAILED_PER_HOUR) return json({ error: "Too many requests" }, 429);
    return json({ error: "Unauthorized" }, 401);
  }
  if (Number(n) >= PER_HOUR) return json({ error: "Rate limit: about 60 requests an hour. Try again later." }, 429);
  return null;
}

/** A body that didn't validate, with every problem named by its path:
 *  unknown fields are listed as such, so a typo never fails silently. */
export function invalid(error: { issues: { code: string; path: PropertyKey[]; message: string; keys?: string[] }[] }) {
  const issues = error.issues.flatMap((i) => {
    const at = i.path.map(String).join(".");
    if (i.code === "unrecognized_keys" && i.keys) {
      return i.keys.map((k) => ({ path: at ? `${at}.${k}` : k, message: "Unknown field" }));
    }
    return [{ path: at || "(body)", message: i.message }];
  });
  return json({ error: "Invalid body", issues }, 400);
}

/** The request's JSON body, or undefined when it isn't JSON. */
export async function readJson(request: Request): Promise<unknown> {
  return request.json().catch(() => undefined);
}

/** Parses an optional ISO date; undefined when absent, null when invalid. */
export function parseDate(value: unknown): Date | null | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string") return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}
