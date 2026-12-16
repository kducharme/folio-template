/* Trackable passwords, against the production database (DATABASE_URL):
     npm run access-code -- create "Linear" "Staff Product Designer role"
     npm run access-code -- list
     npm run access-code -- revoke linear-k7qm2x
   Locally (no DATABASE_URL) the embedded database is held by the dev server,
   so create codes from /admin instead. */
import { randomInt } from "node:crypto";
import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
if (!url) {
  console.error("Set DATABASE_URL (run with `vercel env pull` values) or use /admin locally.");
  process.exit(1);
}
const sql = neon(url);
const [cmd, a, b] = process.argv.slice(2);
const site =
  process.env.SITE_URL?.replace(/\/$/, "") ||
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "http://localhost:3000";

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const makeCode = (label: string) =>
  `${label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 24) || "guest"}-${Array.from(
    { length: 6 },
    () => ALPHABET[randomInt(ALPHABET.length)],
  ).join("")}`;

if (cmd === "create" && a) {
  const code = makeCode(a);
  await sql`insert into access_codes (code, label, note) values (${code}, ${a}, ${b ?? null})`;
  console.log(`${a}: ${code}\nShare link: ${site}/login?code=${code}`);
} else if (cmd === "list") {
  const rows = await sql`
    select c.code, c.label, c.revoked_at, c.last_used_at, count(distinct s.visitor_id)::int as visitors
    from access_codes c left join sessions s on s.access_code_id = c.id
    group by c.id order by c.created_at desc`;
  console.table(rows);
} else if (cmd === "revoke" && a) {
  await sql`update access_codes set revoked_at = now() where code = ${a.toLowerCase()}`;
  console.log(`Revoked ${a}`);
} else {
  console.error('Usage: npm run access-code -- create "<who it\'s for>" ["note"] | list | revoke <code>');
  process.exit(1);
}
