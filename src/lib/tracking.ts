import "server-only";

import { and, desc, eq, sql } from "drizzle-orm";

import { getDb, schema } from "@/lib/db";
import { labelForPath, type SiteCompany } from "@/lib/paths";

/** The visitor's recent pages, newest first, one row per page, Home left out
 *  (it is always at the top of the rail). */
export async function recentPages(visitorId: string, companies: SiteCompany[], limit = 8) {
  const db = await getDb();
  const rows = await db
    .select({
      path: schema.pageViews.path,
      last: sql<string>`max(${schema.pageViews.enteredAt})`.as("last"),
    })
    .from(schema.pageViews)
    .where(and(eq(schema.pageViews.visitorId, visitorId), sql`${schema.pageViews.path} <> '/'`))
    .groupBy(schema.pageViews.path)
    .orderBy(desc(sql`last`))
    .limit(limit);
  return rows.flatMap((r) => {
    const label = labelForPath(r.path, companies);
    return label ? [{ path: r.path, label }] : [];
  });
}
