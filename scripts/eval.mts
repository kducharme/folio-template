/* Runs the eval suite against a running app and writes content/evals/latest.json.
     npm run eval                      local dev server (:3100), EVAL_SECRET from .env.local
     BASE=https://… npm run eval       another deployment (its EVAL_SECRET)
     npm run eval -- --only fit-brief  some cases (comma-separated ids or categories)
     npm run eval -- --runs 3          each case three times; a case passes only if all runs do
     npm run eval -- --no-judge        code checks only */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const base = process.env.BASE ?? "http://localhost:3100";
const runs = Number(flag("--runs") ?? 1);
const only = flag("--only")?.split(",");
const judge = !args.includes("--no-judge");
const concurrency = Number(flag("--concurrency") ?? 3);
/* --backend api runs the agent on the Anthropic API even from a dev machine
   (production's backend); the default is whatever the server would use. */
const forceBackend = flag("--backend");

type Case = { id: string; category: string };
const all: Case[] = JSON.parse(readFileSync("evals/cases.json", "utf8"));
const cases = only ? all.filter((c) => only.includes(c.id) || only.includes(c.category)) : all;

type Result = { id: string; category: string; pass: boolean; checks: { name: string; pass: boolean; detail?: string }[]; ms: number; text: string; tools: string[]; prompt: string };

async function runOne(c: Case): Promise<{ model?: string; result?: Result; error?: string }> {
  const qs = new URLSearchParams({ ...(judge ? {} : { judge: "0" }), ...(forceBackend ? { backend: forceBackend } : {}) });
  const res = await fetch(`${base}/api/evals?${qs}`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env.EVAL_SECRET}` },
    body: JSON.stringify(c),
  });
  if (!res.ok) return { error: `${res.status} ${await res.text()}` };
  return res.json();
}

const jobs = cases.flatMap((c) => Array.from({ length: runs }, () => c));
const out: { c: Case; r: Awaited<ReturnType<typeof runOne>> }[] = [];
let next = 0;
let model = "";
await Promise.all(
  Array.from({ length: concurrency }, async () => {
    while (next < jobs.length) {
      const c = jobs[next++];
      const r: Awaited<ReturnType<typeof runOne>> = await runOne(c).catch((e) => ({ error: String(e) }));
      if ("model" in r && r.model) model = r.model;
      const ok = r.result?.pass;
      console.log(`${ok ? "✓" : "✗"} ${c.id}${r.error ? `  ${r.error.slice(0, 160)}` : ok ? "" : `  ${r.result!.checks.filter((x) => !x.pass).map((x) => x.name + (x.detail ? ` (${x.detail.slice(0, 100)})` : "")).join("; ")}`}`);
      out.push({ c, r });
    }
  }),
);

const byCase = cases.map((c) => {
  const mine = out.filter((o) => o.c.id === c.id);
  const results = mine.flatMap((o) => (o.r.result ? [o.r.result] : []));
  const errors = mine.flatMap((o) => (o.r.error ? [o.r.error] : []));
  const first = results[0];
  return {
    id: c.id,
    category: c.category,
    prompt: first?.prompt ?? "",
    pass: errors.length === 0 && results.length === runs && results.every((r) => r.pass),
    runs: results.length,
    passedRuns: results.filter((r) => r.pass).length,
    ms: results.length ? Math.round(results.reduce((a, r) => a + r.ms, 0) / results.length) : 0,
    tools: first?.tools ?? [],
    failed: [...new Set(results.flatMap((r) => r.checks.filter((x) => !x.pass).map((x) => x.name + (x.detail ? `: ${x.detail}` : ""))))],
    error: errors[0],
    text: first?.text.slice(0, 600) ?? "",
  };
});

const passed = byCase.filter((c) => c.pass).length;
const report = { runAt: new Date().toISOString(), model, runs, judge, total: byCase.length, passed, cases: byCase };
if (!only) {
  mkdirSync("content/evals", { recursive: true });
  writeFileSync("content/evals/latest.json", JSON.stringify(report, null, 2) + "\n");
}
console.log(`\n${passed}/${byCase.length} passed${only ? " (subset; latest.json not written)" : " · wrote content/evals/latest.json"}`);
