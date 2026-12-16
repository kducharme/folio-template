import "server-only";

import { and, count, eq, gt } from "drizzle-orm";

import { getDb, schema } from "@/lib/db";

/* Sign-in's rate limit. Every attempt is recorded with a keyed hash of the
   network (never the IP) and the personal link it came from, if any. A
   network that keeps getting the password wrong is stopped for a while,
   first on that link, then everywhere. */

const WINDOW_MS = 15 * 60 * 1000;
/** Wrong passwords on one personal link from one network. */
export const PER_LINK = 8;
/** Wrong passwords from one network, on any link or none. */
export const PER_NETWORK = 30;

/** Whether the limit is reached; under it, the attempt may go ahead. */
export async function loginBlocked(ipHash: string | null, slug: string | null) {
  const db = await getDb();
  const since = new Date(Date.now() - WINDOW_MS);
  const failed = (extra?: ReturnType<typeof eq>) =>
    db
      .select({ n: count() })
      .from(schema.loginAttempts)
      .where(
        and(eq(schema.loginAttempts.ipHash, ipHash ?? ""), eq(schema.loginAttempts.ok, false), gt(schema.loginAttempts.createdAt, since), extra),
      );
  const [[network], [link]] = await Promise.all([
    failed(),
    slug ? failed(eq(schema.loginAttempts.slug, slug)) : Promise.resolve([{ n: 0 }]),
  ]);
  return Number(network.n) >= PER_NETWORK || Number(link.n) >= PER_LINK;
}

export async function recordAttempt(ipHash: string | null, slug: string | null, ok: boolean) {
  const db = await getDb();
  await db.insert(schema.loginAttempts).values({ ipHash: ipHash ?? "", slug, ok });
}
