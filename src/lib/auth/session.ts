import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";

import { getDb, schema } from "@/lib/db";

import { ADMIN_COOKIE, SESSION_COOKIE, verifyAdmin, verifySession } from "./token";

/** The signed-in visitor for this request, or null. The proxy has already
 *  turned away anyone without a valid cookie; this also turns away a session
 *  that was ended from outside (its invite revoked), which a signed cookie
 *  alone can't know about. */
export const getSession = cache(async () => {
  const jar = await cookies();
  const claims = await verifySession(jar.get(SESSION_COOKIE)?.value);
  if (!claims) return null;
  const db = await getDb();
  const [row] = await db
    .select({ endedAt: schema.sessions.endedAt })
    .from(schema.sessions)
    .where(eq(schema.sessions.id, claims.sid))
    .limit(1);
  return row?.endedAt ? null : claims;
});

export const getVisitor = cache(async () => {
  const session = await getSession();
  if (!session) return null;
  const db = await getDb();
  const [visitor] = await db
    .select()
    .from(schema.visitors)
    .where(eq(schema.visitors.id, session.vid))
    .limit(1);
  return visitor ?? null;
});

export async function isAdmin() {
  const jar = await cookies();
  return verifyAdmin(jar.get(ADMIN_COOKIE)?.value);
}
