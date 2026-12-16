import "server-only";

import { and, eq, gt, sql } from "drizzle-orm";

import { getDb, schema } from "@/lib/db";

/* ── Chat limits ──────────────────────────────────────────────────────────────
   The password keeps strangers out; these keep any one visitor (or one
   network) from running up the bill, and a global cap bounds a bad day.
   Every accepted message is logged as a `chat_message` event carrying the IP,
   which is what the counts read. Override any limit with its env var.
   ─────────────────────────────────────────────────────────────────────────── */

const num = (name: string, fallback: number) => {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
};

export const LIMITS = {
  perVisitorHour: num("CHAT_LIMIT_PER_HOUR", 20),
  perVisitorDay: num("CHAT_LIMIT_PER_DAY", 60),
  perIpDay: num("CHAT_LIMIT_IP_PER_DAY", 150),
  globalDay: num("CHAT_LIMIT_GLOBAL_PER_DAY", 1500),
  maxChars: num("CHAT_MAX_CHARS", 8000),
};

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export type LimitResult = { ok: true } | { ok: false; reason: string; message: string };

export async function checkChatLimits(input: {
  visitorId: string;
  /** The caller's hashed IP (lib/request-ip); raw IPs are never stored. */
  ipHash: string | null;
  text: string;
}): Promise<LimitResult> {
  if (input.text.length > LIMITS.maxChars) {
    return {
      ok: false,
      reason: "too_long",
      message: `That's a long one. Keep messages under ${LIMITS.maxChars.toLocaleString()} characters and I'll take it from there.`,
    };
  }

  const db = await getDb();
  const since = (ms: number) => new Date(Date.now() - ms);
  const count = async (where: ReturnType<typeof and>) => {
    const [row] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.events)
      .where(and(eq(schema.events.type, "chat_message"), where));
    return Number(row?.n ?? 0);
  };

  const [hour, day, global, ip] = await Promise.all([
    count(and(eq(schema.events.visitorId, input.visitorId), gt(schema.events.createdAt, since(HOUR)))),
    count(and(eq(schema.events.visitorId, input.visitorId), gt(schema.events.createdAt, since(DAY)))),
    count(gt(schema.events.createdAt, since(DAY))),
    input.ipHash
      ? count(and(sql`${schema.events.data}->>'ipHash' = ${input.ipHash}`, gt(schema.events.createdAt, since(DAY))))
      : Promise.resolve(0),
  ]);

  const later = "the designer's agent needs a breather. Try again a little later, or reach out to the designer directly.";
  if (global >= LIMITS.globalDay) return { ok: false, reason: "global_day", message: later };
  if (ip >= LIMITS.perIpDay) return { ok: false, reason: "ip_day", message: later };
  if (day >= LIMITS.perVisitorDay)
    return { ok: false, reason: "visitor_day", message: "We've covered a lot today. Pick it back up tomorrow, or reach out to the designer directly." };
  if (hour >= LIMITS.perVisitorHour)
    return { ok: false, reason: "visitor_hour", message: "Let's take a short break. Try again in a little while." };
  return { ok: true };
}

export async function recordChatMessage(input: {
  visitorId: string;
  sessionId: string;
  ipHash: string | null;
  path?: string | null;
}) {
  const db = await getDb();
  await db.insert(schema.events).values({
    visitorId: input.visitorId,
    sessionId: input.sessionId,
    type: "chat_message",
    path: input.path ?? null,
    data: { ipHash: input.ipHash },
  });
}

export async function recordLimited(input: { visitorId: string; sessionId: string; ipHash: string | null; reason: string }) {
  const db = await getDb();
  await db.insert(schema.events).values({
    visitorId: input.visitorId,
    sessionId: input.sessionId,
    type: "rate_limited",
    data: { ipHash: input.ipHash, reason: input.reason },
  });
}
