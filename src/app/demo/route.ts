import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, count, eq, gt } from "drizzle-orm";

import { cookieOptions, SESSION_COOKIE, SESSION_MAX_AGE, signSession } from "@/lib/auth/token";
import { getDb, schema } from "@/lib/db";
import { DEMO_DEFAULTS } from "@/lib/demo";
import { isOpenDemo } from "@/lib/open-demo";
import { requestIpHash, requestOrigin } from "@/lib/request-ip";
import { findOrCreateVisitor, startSession } from "@/lib/visitors";

/** New passwordless sessions one network can open in an hour. */
const DEMO_SESSIONS_PER_HOUR = 12;
const HOUR = 60 * 60 * 1000;

/** Passwordless demo entry when OPEN_DEMO is enabled.
 *  Each visit is its own visitor: no shared chat, and no attachment to the
 *  designer's demo invite (which can hold research copied from real leads). */
export async function GET() {
  if (!isOpenDemo()) redirect("/login");

  const ipHash = await requestIpHash();
  const db = await getDb();
  const since = new Date(Date.now() - HOUR);
  const [{ n }] = await db
    .select({ n: count() })
    .from(schema.sessions)
    .where(and(eq(schema.sessions.ipHash, ipHash ?? ""), eq(schema.sessions.referrer, "open-demo"), gt(schema.sessions.createdAt, since)));
  if (Number(n) >= DEMO_SESSIONS_PER_HOUR) redirect("/login?error=demo-unavailable");

  const visitor = await findOrCreateVisitor({
    name: DEMO_DEFAULTS.name,
    email: `open-demo-${randomUUID()}@example.com`,
    company: DEMO_DEFAULTS.company,
  });
  if (visitor.blockedAt) redirect("/login");

  const session = await startSession({
    visitorId: visitor.id,
    ...(await requestOrigin()),
    ipHash,
    referrer: "open-demo",
    accessCodeId: null,
    inviteId: null,
  });
  await db.insert(schema.events).values({
    visitorId: visitor.id,
    sessionId: session.id,
    type: "login_success",
    path: "/demo",
    data: { via: "open_demo" },
  });
  const token = await signSession({ sid: session.id, vid: visitor.id, name: visitor.name });
  (await cookies()).set(SESSION_COOKIE, token, cookieOptions(SESSION_MAX_AGE));
  redirect("/");
}
