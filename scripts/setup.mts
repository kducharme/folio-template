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

function fillSecret(name: string) {
  if (env.get(name)?.trim()) {
    console.log(`${name} is already set.`);
    return;
  }
  setEnvFileValue(".env.local", name, randomBytes(32).toString("base64url"));
  console.log(`Generated ${name} in .env.local`);
}

fillSecret("SESSION_SECRET");
fillSecret("CRON_SECRET");
fillSecret("EVAL_SECRET");
fillSecret("REPORT_API_TOKEN");

loadEnvFiles();
await runNeonMigrateOnly();

console.log(`
── Next steps ─────────────────────────────────────────────────
Secrets that can be generated are already in .env.local. Their values were not printed.

Locally, with passwords unset, sign in as visitor "portfolio" and admin "admin".
On a Vercel deploy, the first visit asks you to choose a password. You do not paste an API key.

Chat on Vercel uses that account's free AI Gateway allowance. The one step
that is not in the repo: add a card under Vercel → AI Gateway so the free
monthly credit can start. You are not charged for that credit.
No card: set GEMINI_API_KEY from Google AI Studio. See the AI options table in the README.

Optional later, one key:
   • ANTHROPIC_API_KEY    — Claude
   • OPENAI_API_KEY       — OpenAI
   • AI_GATEWAY_API_KEY   — Gateway on a host that is not Vercel
   • MODEL                — the model id for whichever key is active
   • SITE_URL             — only if invite links should use a custom domain
   • OPEN_DEMO            — leave unset

Then:
   npm run dev -- -p 3100
   npm run verify

Coding agents: read AGENTS.md, then skills/folio-setup/SKILL.md.
`);