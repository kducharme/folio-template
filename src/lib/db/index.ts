import "server-only";

import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { neon } from "@neondatabase/serverless";
import type { BatchItem } from "drizzle-orm/batch";
import { drizzle as drizzleNeon, type NeonHttpDatabase } from "drizzle-orm/neon-http";

import * as schema from "./schema";

/* Neon in production (DATABASE_URL, or POSTGRES_URL from the Vercel
   integration). Without one, an embedded Postgres in .data/ so the app runs
   locally with nothing provisioned. Both speak the same Drizzle query API. */

export type DB = NeonHttpDatabase<typeof schema>;

const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;

const globalForDb = globalThis as unknown as { __db?: Promise<DB> };

async function connectLocal(): Promise<DB> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dir = join(process.cwd(), ".data", "pglite");
  mkdirSync(dir, { recursive: true });
  const client = new PGlite(dir);
  /* PGlite is one process's database. Next dev restarts its server on a
     config change; close cleanly when told to stop, or the files can be left
     half-written and the next start can't open them. */
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => {
      void client.close().finally(() => process.exit(0));
    });
  }
  const db = drizzle({ client, schema });
  await migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") });
  return db as unknown as DB;
}

export function getDb(): Promise<DB> {
  if (!globalForDb.__db) {
    globalForDb.__db = url
      ? Promise.resolve(drizzleNeon({ client: neon(url), schema }))
      : connectLocal().catch((err) => {
          globalForDb.__db = undefined;
          throw err;
        });
  }
  return globalForDb.__db;
}

/** Runs the statements in one transaction, all or nothing. Neon's HTTP
 *  driver can't hold a transaction open across round trips, so they go as
 *  one batch; the local database runs them in an ordinary transaction.
 *  Statements can't read each other's results: generate ids up front. */
export async function atomically(build: (db: DB) => BatchItem<"pg">[]) {
  const db = await getDb();
  if (url) {
    const items = build(db);
    if (items.length) await db.batch(items as [BatchItem<"pg">, ...BatchItem<"pg">[]]);
    return;
  }
  type Local = { transaction: (fn: (tx: DB) => Promise<void>) => Promise<void> };
  await (db as unknown as Local).transaction(async (tx) => {
    for (const statement of build(tx)) await statement;
  });
}

export { schema };
