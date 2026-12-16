#!/usr/bin/env tsx
/* First-time local setup: env file, session secret, migrations, next steps. */
import { copyFileSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";

import { loadEnvFiles, readEnvFile, setEnvFileValue } from "./_load-env.mts";
import { runNeonMigrateOnly } from "./_db.mts";

const root = process.cwd();
const example = join(root, ".env.example");
const local = join(root, ".env.local");

if (!existsSync(example)) {
  console.error("Missing .env.example in the project root.");
  process.exit(1);
}

if (!existsSync(local)) {
  copyFileSync(example, local);
  console.log("Created .env.local from .env.example");
} else {
  console.log(".env.local already exists (secrets were not overwritten).");
}

const env = readEnvFile(".env.local");
const session = env.get("SESSION_SECRET")?.trim();
if (!session) {
  const secret = randomBytes(32).toString("base64url");
  setEnvFileValue(".env.local", "SESSION_SECRET", secret);
  console.log("Generated SESSION_SECRET in .env.local");
} else {
  console.log("SESSION_SECRET is already set.");
}

loadEnvFiles();
await runNeonMigrateOnly();

console.log(`
── Next steps ─────────────────────────────────────────────────
1. Add secrets you must supply (ask the owner if needed):
   • ANTHROPIC_API_KEY   — agent chat in production / API backend
   • ADMIN_PASSWORD      — hash with: npm run hash-password -- 'your-admin-password'
   • PORTFOLIO_PASSWORD  — optional locally (defaults to "portfolio" in dev)

2. Optional but recommended:
   • DEMO_INVITE_PASSWORD — demo reviewer sign-in (/admin → Demo account)
   • SITE_URL             — absolute URL for invite links (e.g. http://localhost:3100)
   • OPEN_DEMO            — leave unset. true makes /demo public and can spend the Anthropic key
   • REPORT_API_TOKEN     — machine API for invites (openssl rand -hex 32)

3. Install and run:
   npm install
   npm run dev -- -p 3100

4. Verify:
   npm run verify

Coding agents: read AGENTS.md for the full first-run checklist.
`);