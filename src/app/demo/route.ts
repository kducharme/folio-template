import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { seedPreparedWelcome } from "@/lib/agent/prepared-welcome";
import { cookieOptions, SESSION_COOKIE, SESSION_MAX_AGE, signSession } from "@/lib/auth/token";
import { getDb, schema } from "@/lib/db";
import { DEMO_DEFAULTS, ensureDemoInvite } from "@/lib/demo";
import { isOpenDemo } from "@/lib/open-demo";
import { requestIpHash, requestOrigin } from "@/lib/request-ip";
import { findOrCreateVisitor, startSession } from "@/lib/visitors";

/** Passwordless demo entry when OPEN_DEMO is enabled. */
export async function GET() {
  if (!isOpenDemo()) redirect("/login");
  const invite = await ensureDemoInvite();
  if (!invite || invite.revokedAt) redirect("/login?error=demo-unavailable");

  const visitor = await findOrCreateVisitor({
    name: DEMO_DEFAULTS.name,
    company: DEMO_DEFAULTS.company,
    invite,
  });
  if (visitor.blockedAt) redirect("/login");

  const ipHash = await requestIpHash();
  const session = await startSession({
    visitorId: visitor.id,
    ...(await requestOrigin()),
    ipHash,
    referrer: null,
    accessCodeId: null,
    inviteId: invite.id,
  });
  const db = await getDb();
  await db.insert(schema.events).values({
    visitorId: visitor.id,
    sessionId: session.id,
    type: "login_success",
    path: "/demo",
    data: { via: "open_demo" },
  });
  await seedPreparedWelcome(visitor, invite).catch((err) => console.warn("[demo] couldn't seed the welcome", err));
  const token = await signSession({ sid: session.id, vid: visitor.id, name: visitor.name });
  (await cookies()).set(SESSION_COOKIE, token, cookieOptions(SESSION_MAX_AGE));
  redirect("/");
}