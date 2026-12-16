/* Applies the SQL in /drizzle to the database in DATABASE_URL (or
   POSTGRES_URL). Runs before every production build; with no URL set it does
   nothing, since local dev migrates its embedded database on first connect.
   After migrating, refreshes the public OnBoard sample invite's plan when
   that invite exists. The password and slug stay as they are. */
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";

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
  const sql = neon(url);
  await migrate(drizzle({ client: sql }), { migrationsFolder: "./drizzle" });
  console.log("[migrate] Database is up to date.");
  const plan = JSON.parse(readFileSync(new URL("./onboard-sample-plan.json", import.meta.url), "utf8"));
  const updated = await sql`
    update invites
    set research = jsonb_set(research, '{plan}', ${JSON.stringify(plan)}::jsonb, true),
        research_at = now()
    where slug = 'onboard-sample' and research is not null
    returning slug
  `;
  console.log(`[migrate] onboard-sample plan ${updated.length ? "updated" : "not found"}`);
}
