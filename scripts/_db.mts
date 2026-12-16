/* Database connection for CLI scripts (no server-only). */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { migrate as migrateNeon } from "drizzle-orm/neon-http/migrator";

import * as schema from "../src/lib/db/schema";

export type ScriptDb = Awaited<ReturnType<typeof getScriptDb>>;

const url = () => process.env.DATABASE_URL ?? process.env.POSTGRES_URL;

export async function getScriptDb() {
  const connection = url();
  if (connection) {
    const db = drizzleNeon({ client: neon(connection), schema });
    return { db, kind: "neon" as const, close: async () => {} };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dir = join(process.cwd(), ".data", "pglite");
  mkdirSync(dir, { recursive: true });
  const client = new PGlite(dir);
  const db = drizzle({ client, schema });
  await migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") });
  return {
    db,
    kind: "pglite" as const,
    close: async () => {
      await client.close();
    },
  };
}

export async function runNeonMigrateOnly() {
  const connection = url();
  if (!connection) {
    console.log("[db] No DATABASE_URL; embedded PGlite migrates on first connect.");
    return;
  }
  const db = drizzleNeon({ client: neon(connection), schema });
  await migrateNeon(db, { migrationsFolder: "./drizzle" });
}