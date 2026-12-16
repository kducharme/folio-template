#!/usr/bin/env tsx
/* Ensure demo invite exists when DEMO_INVITE_PASSWORD is set; document OPEN_DEMO. */
import { eq } from "drizzle-orm";

import { loadEnvFiles } from "./_load-env.mts";
import { getScriptDb } from "./_db.mts";
import { hashInvitePassword, makeInviteSlug } from "./_invite-crypto.mts";
import * as schema from "../src/lib/db/schema";

loadEnvFiles();

const openDemo = process.env.OPEN_DEMO?.trim().toLowerCase() === "true";
const demoPassword = process.env.DEMO_INVITE_PASSWORD?.trim();

console.log("── Demo seeding ──────────────────────────────────────────────");
if (openDemo) {
  console.log(
    "OPEN_DEMO=true: visitors can use /demo for a passwordless demo flow (no sign-in password).",
  );
  console.log("Set SITE_URL so personal links and redirects use the correct host.");
}

if (!demoPassword && !openDemo) {
  console.log(`
No DEMO_INVITE_PASSWORD and OPEN_DEMO is not true.

Options:
  • Set DEMO_INVITE_PASSWORD in .env.local, then re-run npm run seed:demo
  • Or set OPEN_DEMO=true for passwordless /demo (starter template)
  • Or create the demo account from /admin while signed in as admin

Demo defaults: "Demo Reviewer" at a sample company (see lib/demo.ts).
`);
  process.exit(0);
}

if (!demoPassword) {
  console.log(
    "OPEN_DEMO without DEMO_INVITE_PASSWORD: demo row is optional until someone visits /demo or admin creates it.",
  );
  process.exit(0);
}

let closed = async () => {};
try {
  const { db, close } = await getScriptDb();
  closed = close;

  const [existing] = await db
    .select()
    .from(schema.invites)
    .where(eq(schema.invites.demo, true))
    .limit(1);

  const hash = hashInvitePassword(demoPassword);
  const defaults = {
    name: "Demo Reviewer",
    company: "Linear",
    role: "Principal Product Designer",
    note: "Demo account (seed-demo.mts). Left out of reports.",
  };

  if (existing) {
    if (existing.passwordHash !== hash) {
      await db
        .update(schema.invites)
        .set({ passwordHash: hash })
        .where(eq(schema.invites.id, existing.id));
      console.log("Updated demo invite password hash.");
    } else {
      console.log("Demo invite already exists with matching password.");
    }
    const site = process.env.SITE_URL?.replace(/\/$/, "") ?? "http://localhost:3100";
    if (existing.slug) {
      console.log(`Personal link: ${site}/i/${existing.slug}`);
    }
    console.log(`Sign in at /login as "${defaults.name}" with DEMO_INVITE_PASSWORD.`);
    process.exit(0);
  }

  const slug = makeInviteSlug();
  const [created] = await db
    .insert(schema.invites)
    .values({
      passwordHash: hash,
      slug,
      demo: true,
      ...defaults,
    })
    .returning();

  if (created) {
    const site = process.env.SITE_URL?.replace(/\/$/, "") ?? "http://localhost:3100";
    console.log("Created demo invite.");
    console.log(`Personal link: ${site}/i/${slug}`);
    console.log(`Sign in at /login as "${defaults.name}" with DEMO_INVITE_PASSWORD.`);
  } else {
    console.log("Demo invite insert had no effect (race or conflict); check /admin.");
  }
} catch (err) {
  console.warn(
    "Could not reach a database (dev server may hold PGlite lock, or DATABASE_URL is wrong).",
  );
  console.warn(err instanceof Error ? err.message : err);
  console.log(`
Safe fallback:
  1. npm run dev
  2. Sign in to /admin (local default password: admin)
  3. Use "Demo account" to create or reset the demo invite
`);
  process.exit(1);
} finally {
  await closed();
}