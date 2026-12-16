/* Posts the fixture invite to a running Folio (local or deployed).
   Reads REPORT_API_TOKEN from the environment. Does not print the token.
   Prints the invite URL. Prints the password only when --show-password is set,
   because the API returns it once and a person has to copy it. */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { loadEnvFiles } from "./_load-env.mts";

loadEnvFiles();

const base = (process.env.SITE_URL || "http://localhost:3100").replace(/\/$/, "");
const token = process.env.REPORT_API_TOKEN?.trim();
const showPassword = process.argv.includes("--show-password");

if (!token) {
  console.error("REPORT_API_TOKEN is unset. Generate one with openssl rand -hex 32 and put it in .env.local. Do not commit it.");
  process.exit(1);
}

const payload = JSON.parse(readFileSync(join(process.cwd(), "skills/create-tailored-invite/example-payload.json"), "utf8"));
const res = await fetch(`${base}/api/agent/invites`, {
  method: "POST",
  headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
  body: JSON.stringify(payload),
});
const body = (await res.json().catch(() => null)) as { url?: string; password?: string; inviteId?: string; error?: string; research?: { findings?: number } } | null;
if (!res.ok || !body?.url || !body.inviteId) {
  console.error(`Invite failed (${res.status}).`, body?.error ?? "No url in the response.");
  process.exit(1);
}
if (!body.research || body.research.findings !== 1) {
  console.error("Invite was created without the research package attached.");
  process.exit(1);
}
console.log(`Invite created: ${body.url}`);
console.log(`Research findings attached: ${body.research.findings}`);
if (showPassword && body.password) console.log(`Password (shown once): ${body.password}`);
else console.log("Password returned and withheld. Re-run with --show-password only when the person is ready to copy it.");
