/* Creates the public OnBoard sample invite once, during a production build,
   when SAMPLE_ONBOARD_INVITE_PASSWORD is set. The password is meant to be
   shared. Remove the variable after the invite exists; this script then
   does nothing. It does not print the password. */
import { scryptSync, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { neon } from "@neondatabase/serverless";

const SLUG = "onboard-sample";
const WELCOME =
  "I'm Alex Rivera. I design B2B products where people have to trust what the software shows them. For OnBoard's principal role, I'd start with Northstar Assistant, a guided coworker that shows its work and asks for review. Write me at alex@example.com.";

function hashInvitePassword(input: string) {
  const normalized = input.trim().toLowerCase().split(/[\s\-_.]+/).filter(Boolean).join("-");
  return `scrypt1:${scryptSync(normalized, Buffer.from("portfolio-invite-v1"), 32).toString("base64url")}`;
}

export async function seedSampleInvite(databaseUrl: string) {
  const password = process.env.SAMPLE_ONBOARD_INVITE_PASSWORD?.trim();
  if (!password) return;
  const sql = neon(databaseUrl);
  const existing = await sql`select id from invites where slug = ${SLUG} limit 1`;
  if (existing.length) {
    console.log("[sample-invite] onboard-sample already exists");
    return;
  }

  const raw = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "sample-onboard.json"), "utf8")) as {
    audience: { finding: string; sourceUrl: string; confidence: number }[];
  };
  const research = {
    ...raw,
    audience: raw.audience.map((finding) => ({ ...finding, id: randomUUID().slice(0, 8) })),
    updatedAt: new Date().toISOString(),
    by: "assistant",
  };
  const teaser = {
    v: 2,
    welcome: WELCOME,
    rounds: [{ ask: "What should I look at first?", reply: WELCOME, project: "northstar-assistant" }],
    teaser: { ask: "Why this work?", reply: WELCOME },
  };

  const companyId = randomUUID();
  const jobId = randomUUID();
  const contactId = randomUUID();
  const inviteId = randomUUID();
  const visitorId = randomUUID();
  const hash = hashInvitePassword(password);

  await sql`
    insert into companies (id, name, name_key, website, remote_policy, notes)
    values (${companyId}, 'OnBoard', 'onboard', 'https://www.onboardmeetings.com/', 'Fully remote in the US', 'Sample company for the public OnBoard invite.')
    on conflict (name_key) do nothing
  `;
  const [company] = await sql`select id from companies where name_key = 'onboard' limit 1`;
  const companyRowId = company.id as string;

  await sql`
    insert into jobs (id, company_id, title, url, source, location, remote, status, priority, notes)
    values (
      ${jobId},
      ${companyRowId},
      'Principal Product Designer',
      'https://job-boards.greenhouse.io/onboardmeetings/jobs/6270243004',
      'assistant_sourced',
      'United States',
      true,
      'interested',
      2,
      'Sample invite for the public demo. Reports to VP of Design. No named hiring manager on the posting.'
    )
  `;
  await sql`
    insert into contacts (id, company_id, name, kind, title, notes)
    values (
      ${contactId},
      ${companyRowId},
      'OnBoard design team',
      'lead',
      'VP of Design (reports-to; not named on the posting)',
      'No hiring manager was named on the public posting.'
    )
  `;
  await sql`insert into job_contacts (job_id, contact_id) values (${jobId}, ${contactId})`;
  await sql.query(
    `insert into invites (
      id, password_hash, name, company, note, role, job_posting_url, company_url,
      slug, teaser, job_id, contact_id, source, research, research_at
    ) values (
      $1, $2, 'OnBoard design team', 'OnBoard',
      'Sample invite for the public demo. Principal Product Designer, reports to VP of Design, remote US.',
      'Principal Product Designer',
      'https://job-boards.greenhouse.io/onboardmeetings/jobs/6270243004',
      'https://www.onboardmeetings.com/',
      $3, $4::jsonb, $5, $6, 'assistant_sourced', $7::jsonb, now()
    )`,
    [inviteId, hash, SLUG, JSON.stringify(teaser), jobId, contactId, JSON.stringify(research)],
  );
  await sql`
    insert into visitors (id, name, company, invite_id)
    values (${visitorId}, 'OnBoard design team', 'OnBoard', ${inviteId})
  `;
  await sql`
    insert into inbox_items (id, visitor_id, slug, title, preview, kind, status, position, source)
    values
      (${randomUUID()}, ${visitorId}, 'intro', 'Introduction', 'OnBoard, the short version of me for a Principal Product Designer role.', 'default', 'unread', 0, 'default'),
      (${randomUUID()}, ${visitorId}, 'why-onboard', 'Why Alex, for OnBoard', 'How the assistant work lines up with a principal role on a governance product.', 'default', 'unread', 10, 'research'),
      (${randomUUID()}, ${visitorId}, 'reach-out', 'Reach out to Alex', 'Saved the best for last: the real me, one message away.', 'default', 'unread', 1000, 'default')
  `;
  console.log("[sample-invite] created /i/onboard-sample");
}
