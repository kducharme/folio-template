/* Applies the SQL in /drizzle to the database in DATABASE_URL (or
   POSTGRES_URL). Runs before every production build; with no URL set it does
   nothing, since local dev migrates its embedded database on first connect. */
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";

import { seedSampleInvite } from "./seed-sample-invite.mts";

const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;

/* A preview build must never migrate (or later read and write) production's
   database. Until previews get their own Neon branch, they skip migrations.
   Once branching is on for Preview in the Neon integration, set
   PREVIEW_DATABASE_ISOLATED=true for Preview and they migrate normally. */
if (process.env.VERCEL_ENV === "preview" && process.env.PREVIEW_DATABASE_ISOLATED !== "true") {
  console.log(
    "[migrate] SKIPPING migrations on Preview build (shared database, no Neon branching). Preview will use production schema as-is.",
  );
  process.exit(0);
}

if (!url) {
  console.log("[migrate] No DATABASE_URL; skipping (local dev uses the embedded database).");
} else {
  await migrate(drizzle({ client: neon(url) }), { migrationsFolder: "./drizzle" });
  console.log("[migrate] Database is up to date.");
  await seedSampleInvite(url);
}
