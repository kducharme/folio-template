#!/usr/bin/env tsx
/* Validate environment and optionally probe a running dev server. */
import { loadEnvFiles } from "./_load-env.mts";

loadEnvFiles();

const args = new Set(process.argv.slice(2));
const production = args.has("--production");
const skipHttp = args.has("--no-http");

type Issue = { level: "error" | "warn"; message: string };

function env(name: string) {
  const v = process.env[name]?.trim();
  return v && v.length > 0 ? v : undefined;
}

function requireVar(name: string, issues: Issue[], hint?: string) {
  if (!env(name)) {
    issues.push({
      level: "error",
      message: `Missing ${name}.${hint ? ` ${hint}` : ""}`,
    });
  }
}

const issues: Issue[] = [];

if (production) {
  requireVar("DATABASE_URL", issues, "Use Neon on Vercel or set POSTGRES_URL.");
  requireVar("SESSION_SECRET", issues);
  if (!env("PORTFOLIO_PASSWORD") || !env("ADMIN_PASSWORD")) {
    issues.push({
      level: "warn",
      message: "PORTFOLIO_PASSWORD or ADMIN_PASSWORD is unset. A new Vercel site asks for a password on /setup. Set them here only if you want to override that.",
    });
  }
  if (!env("ANTHROPIC_API_KEY")) {
    issues.push({
      level: "warn",
      message: "No provider key is set. On Vercel, chat uses AI Gateway. Add a card under AI Gateway once, or set GEMINI_API_KEY for a no-card free tier.",
    });
  }
  if (!env("CRON_SECRET")) {
    issues.push({
      level: "warn",
      message: "CRON_SECRET is unset. The daily learnings job stays off until you set one. The site works without it.",
    });
  }
  if (!env("SITE_URL") && !env("VERCEL_URL") && !env("VERCEL_PROJECT_PRODUCTION_URL")) {
    issues.push({
      level: "warn",
      message: "SITE_URL is unset. Invite links fall back to the Vercel domain, or http://localhost:3100 locally.",
    });
  }
} else {
  if (!env("SESSION_SECRET")) {
    issues.push({
      level: "warn",
      message: "SESSION_SECRET unset — run npm run setup or set it in .env.local.",
    });
  }
  if (!env("DATABASE_URL") && !env("POSTGRES_URL")) {
    console.log("Local mode: no DATABASE_URL — PGlite in .data/ will be used at runtime.");
  }
}

if (env("OPEN_DEMO")?.toLowerCase() === "true" || env("OPEN_DEMO") === "1") {
  issues.push({
    level: "warn",
    message:
      "OPEN_DEMO is on: /demo signs anyone in as a visitor and chat can spend ANTHROPIC_API_KEY up to the chat limits. Set a spending cap on that key.",
  });
}
if (production) {
  for (const name of ["PORTFOLIO_PASSWORD", "ADMIN_PASSWORD"]) {
    const value = env(name);
    if (value && !value.startsWith("scrypt:")) {
      issues.push({
        level: "warn",
        message: `${name} is not an scrypt: hash. Run npm run hash-password and store the hash, not the password.`,
      });
    }
  }
}

if (env("REPORT_API_TOKEN") === "") {
  issues.push({ level: "warn", message: "REPORT_API_TOKEN is empty; /api/agent/* returns 401." });
}

for (const i of issues.filter((x) => x.level === "warn")) {
  console.warn(`[verify] warn: ${i.message}`);
}
for (const i of issues.filter((x) => x.level === "error")) {
  console.error(`[verify] error: ${i.message}`);
}

const hasErrors = issues.some((x) => x.level === "error");
if (hasErrors) {
  console.error("\nFix the errors above (see AGENTS.md and .env.example), then re-run npm run verify.");
  process.exit(1);
}

const port = env("PORT") ?? "3100";
const base =
  env("SITE_URL") ??
  env("NEXT_PUBLIC_SITE_URL") ??
  `http://localhost:${port}`;

if (!skipHttp) {
  const loginUrl = `${base.replace(/\/$/, "")}/login`;
  try {
    const res = await fetch(loginUrl, { redirect: "manual" });
    if (res.status >= 200 && res.status < 400) {
      console.log(`[verify] HTTP OK ${loginUrl} (${res.status})`);
    } else {
      console.warn(
        `[verify] ${loginUrl} returned ${res.status}. Start the app: npm run dev -- -p ${port}`,
      );
    }
  } catch {
    console.warn(
      `[verify] Could not reach ${loginUrl}. Start the app or pass --no-http to skip.`,
    );
  }
}

console.log("[verify] Environment checks passed.");
process.exit(0);